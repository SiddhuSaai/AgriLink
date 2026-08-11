import mongoose from "mongoose"
import {
  Product,
  syncVariantRollup,
  IRRIGATION_METHODS,
  FERTILIZER_TYPES,
  PESTICIDE_STATUSES,
  CERTIFICATIONS,
  MAX_VARIANTS,
  MAX_IMAGES,
} from "../models/Product.js"
import { Category } from "../models/Category.js"
import { computeProductEmbedding, searchProducts } from "../lib/productSearch.js"
import { translateFields, translationCoverage } from "../lib/translate.js"
import { TRANSLATION_TARGETS } from "../i18n/index.js"
import { uploadBuffer, deleteFile, streamImageTo, sendImageNotFound } from "../lib/gridfs.js"
import { logEvent } from "../models/Event.js"

// `embedding` is 384 floats. It's the input to Atlas Vector Search and no
// client ever reads it, so excluding it here keeps a listings response a few
// KB instead of a few hundred.
const WITHOUT_EMBEDDING = "-embedding"

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]

// multer already caps file size, but it accepts any mimetype — without this a
// farmer could upload a PDF (or anything else) that then renders as a broken
// image on every buyer's screen with no indication of why.
//
// The validators in this file take `t` (req.t) rather than reading a request
// off a module global: they're pure functions returning a ready-to-send
// message, and threading the translator keeps them that way.
function validateImages(files, t) {
  for (const file of files || []) {
    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      return t("errors.product.imageType", { name: file.originalname, type: file.mimetype || t("errors.product.unknownFileType") })
    }
  }
  return null
}

async function storeImages(files) {
  return Promise.all(files.map((f) => uploadBuffer(f.buffer, f.originalname, f.mimetype)))
}

// Variants arrive as a JSON string: multipart form data (needed for the image
// uploads on the same request) has no way to express an array of objects.
// Returns { variants } or { error } — never throws on malformed client input.
function parseVariants(raw, t) {
  if (raw === undefined) return { variants: undefined }

  let parsed
  try {
    parsed = typeof raw === "string" ? JSON.parse(raw) : raw
  } catch {
    return { error: t("errors.product.variantsJson") }
  }
  if (!Array.isArray(parsed)) return { error: t("errors.product.variantsArray") }
  if (!parsed.length) return { error: t("errors.product.variantsRequired") }
  if (parsed.length > MAX_VARIANTS) return { error: t("errors.product.tooManyVariants", { max: MAX_VARIANTS }) }

  const seen = new Set()
  const variants = []

  for (const [i, v] of parsed.entries()) {
    // The "Pack size N" prefix is interpolated into each message rather than
    // prepended to it — word order differs by language, so a sentence has to
    // be one key, not two concatenated fragments.
    const index = i + 1
    const label = String(v?.label ?? "").trim()
    if (!label) return { error: t("errors.product.variantLabelRequired", { index }) }

    // Case-insensitive so "1 KG" and "1 kg" can't both exist — two variants
    // that read identically to a buyer would make the selector nonsense.
    const key = label.toLowerCase()
    if (seen.has(key)) return { error: t("errors.product.duplicateVariantLabel", { label }) }
    seen.add(key)

    const price = Number(v?.price)
    if (!Number.isFinite(price) || price <= 0) return { error: t("errors.product.variantPriceInvalid", { index, label }) }

    const quantity = Number(v?.quantity)
    if (!Number.isInteger(quantity) || quantity < 0) {
      return { error: t("errors.product.variantStockInvalid", { index, label }) }
    }

    // An "original price" that isn't actually higher than what's being charged
    // is a dark pattern, not a discount. Rejected rather than silently dropped
    // so the seller finds out they typed it wrong.
    let mrp
    if (v?.mrp !== undefined && v.mrp !== null && v.mrp !== "") {
      mrp = Number(v.mrp)
      if (!Number.isFinite(mrp) || mrp <= price) {
        return { error: t("errors.product.variantMrpInvalid", { index, label }) }
      }
    }

    const variant = { label, price, quantity }
    if (mrp !== undefined) variant.mrp = mrp
    // Preserve the subdocument id on edit so cart entries and pending offers
    // that already point at this variant survive an unrelated product edit.
    if (v?._id && mongoose.isValidObjectId(v._id)) variant._id = new mongoose.Types.ObjectId(v._id)
    variants.push(variant)
  }

  return { variants }
}

// Resolves the category reference and returns the denormalized name with it.
async function resolveCategory(categoryId, t) {
  if (!categoryId || !mongoose.isValidObjectId(categoryId)) {
    return { error: t("errors.product.categoryRequired") }
  }
  // `i18n` comes along so applyTranslations() can denormalize the category's
  // translated names onto the product rather than re-deriving them from the
  // glossary — the Category document may carry an admin's hand-correction,
  // and the glossary would silently overwrite it with its own guess.
  const category = await Category.findById(categoryId).select("name active i18n").lean()
  if (!category) return { error: t("errors.product.categoryMissing") }
  if (!category.active) return { error: t("errors.product.categoryInactive", { name: category.name }) }
  return { category }
}

// Public marketplace browse — search (hybrid by default) + category/price
// filters. No query text at all just returns the filtered list, newest first.
export async function list(req, res) {
  const { q, mode, category, minPrice, maxPrice, limit, sort, inStock, ids } = req.query

  // Resolve a specific set of ids — used by the buyer app's "recently viewed"
  // rail, which keeps only ids client-side and resolves them here. Ids that no
  // longer exist (deleted or moderated away) simply don't come back, which is
  // what lets the rail self-heal instead of rendering dead links forever.
  if (ids !== undefined) {
    const wanted = String(ids)
      .split(",")
      .map((s) => s.trim())
      .filter((s) => mongoose.isValidObjectId(s))
      .slice(0, 50)
    if (!wanted.length) return res.json({ products: [] })

    const found = await Product.find({ _id: { $in: wanted }, status: { $ne: "rejected" } })
      .select(WITHOUT_EMBEDDING)
      .lean()

    // Returned in the order the client asked for, not Mongo's natural order —
    // "recently viewed" is meaningless if it comes back shuffled.
    const byId = new Map(found.map((p) => [String(p._id), p]))
    return res.json({ products: wanted.map((id) => byId.get(id)).filter(Boolean) })
  }

  // `category` is a slug in the URL (shareable, readable) but an ObjectId in
  // the documents — resolve it here so the storefront never has to know ids.
  let categoryId
  if (category) {
    const found = await Category.findOne({ slug: String(category).toLowerCase() }).select("_id").lean()
    if (!found) return res.json({ products: [] })
    categoryId = found._id
  }

  // Number("") is 0, not NaN — an empty `minPrice=` query param would
  // otherwise silently become a real "price >= 0" filter.
  const toNumber = (value) => {
    if (value === undefined || value === "") return undefined
    const n = Number(value)
    return Number.isFinite(n) ? n : undefined
  }

  const products = await searchProducts(q, {
    mode: mode || "hybrid",
    category: categoryId,
    minPrice: toNumber(minPrice),
    maxPrice: toNumber(maxPrice),
    inStockOnly: inStock === "true",
    sort: sort || "newest",
    limit: Math.min(Number(limit) || 24, 100),
  })
  res.json({ products })
}

// Farmer's own listings, including pending/rejected ones the public browse
// endpoint hides — a farmer needs to see and manage everything they own.
export async function mine(req, res) {
  const products = await Product.find({ owner: req.userId })
    .select(WITHOUT_EMBEDDING)
    .populate("category", "name slug")
    .sort({ createdAt: -1 })
    .lean()
  res.json({ products })
}

export async function getOne(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: req.t("errors.product.notFound") })
  }
  // Populated with the farmer's public details — the buyer product page shows
  // who they're actually buying from, and `verified` is what makes the admin
  // farmer-verification flow visible to buyers instead of an invisible flag.
  const product = await Product.findById(req.params.id)
    .select(WITHOUT_EMBEDDING)
    .populate("owner", "name verified createdAt")
    .populate("category", "name slug")
    .lean()
  if (!product) return res.status(404).json({ error: req.t("errors.product.notFound") })
  res.json({ product })
}

// Caching policy (immutable on a hit, briefly cached on a miss, and the
// language Vary stripped) lives in lib/gridfs.js so all three image routes
// share exactly one copy of it.
export async function getImage(req, res) {
  if (!mongoose.isValidObjectId(req.params.fileId)) return sendImageNotFound(res)
  streamImageTo(res, new mongoose.Types.ObjectId(req.params.fileId))
}

// Crop Passport fields are required on create — a flagship transparency
// feature is only meaningful if every listing actually has one, not an
// optional afterthought that's usually empty. See CLAUDE.md "Crop Passport".
function validatePassportFields(body, t) {
  const { village, district, state, harvestDate, irrigationMethod, fertilizerUsed, pesticideStatus, certification, shelfLifeDays } = body

  if (!village || !village.trim()) return t("errors.product.villageRequired")
  if (!district || !district.trim()) return t("errors.product.districtRequired")
  if (!state || !state.trim()) return t("errors.product.stateRequired")

  if (!harvestDate || Number.isNaN(new Date(harvestDate).getTime())) return t("errors.product.harvestDateRequired")
  // End of today in the server's timezone, not `Date.now()` — a farmer in IST
  // entering today's date sends midnight UTC, which is ahead of a UTC server's
  // clock for the first 5.5 hours of the day and would be rejected as "future".
  const endOfToday = new Date()
  endOfToday.setHours(23, 59, 59, 999)
  if (new Date(harvestDate).getTime() > endOfToday.getTime()) return t("errors.product.harvestDateFuture")

  // The enum values stay English inside the interpolated list — they're what
  // the client must send back, not display copy.
  if (!IRRIGATION_METHODS.includes(irrigationMethod)) return t("errors.product.irrigationInvalid", { options: IRRIGATION_METHODS.join(", ") })
  if (!FERTILIZER_TYPES.includes(fertilizerUsed)) return t("errors.product.fertilizerInvalid", { options: FERTILIZER_TYPES.join(", ") })
  if (!PESTICIDE_STATUSES.includes(pesticideStatus)) return t("errors.product.pesticideInvalid", { options: PESTICIDE_STATUSES.join(", ") })
  if (certification !== undefined && certification !== "" && !CERTIFICATIONS.includes(certification)) {
    return t("errors.product.certificationInvalid", { options: CERTIFICATIONS.join(", ") })
  }
  if (shelfLifeDays !== undefined && shelfLifeDays !== "" && shelfLifeDays !== null) {
    const n = Number(shelfLifeDays)
    if (!Number.isInteger(n) || n < 0 || n > 3650) return t("errors.product.shelfLifeInvalid")
  }
  return null
}

function applyPassport(product, body) {
  const { farmName, village, district, state, harvestDate, irrigationMethod, fertilizerUsed, pesticideStatus, certification, shelfLifeDays, storageAdvice } =
    body

  if (farmName !== undefined) product.farmName = farmName.trim()
  if (village !== undefined) product.village = village.trim()
  if (district !== undefined) product.district = district.trim()
  if (state !== undefined) product.state = state.trim()
  if (harvestDate !== undefined) product.harvestDate = harvestDate
  if (irrigationMethod !== undefined) product.irrigationMethod = irrigationMethod
  if (fertilizerUsed !== undefined) product.fertilizerUsed = fertilizerUsed
  if (pesticideStatus !== undefined) product.pesticideStatus = pesticideStatus
  if (certification !== undefined) product.certification = certification || "None"
  if (storageAdvice !== undefined) product.storageAdvice = storageAdvice.trim()
  if (shelfLifeDays !== undefined) {
    product.shelfLifeDays = shelfLifeDays === "" || shelfLifeDays === null ? undefined : Number(shelfLifeDays)
  }
}

// Writes the Tamil/Hindi/Telugu renderings of everything on this listing that
// is free prose. The seller types English — that's what the form and their
// keyboard offer, and CLAUDE.md is explicit that they should — so this is the
// only thing standing between a Tamil-reading buyer and a listing they can't
// read. See server/src/lib/translate.js for how the glossary works and why
// there's no translation API involved.
//
// Cheap enough to run synchronously in the request (a dictionary walk over a
// title and a paragraph, no model, no network), unlike the embedding beside
// it — so there's no "created but not yet translated" window to manage.
//
// MUST be called before syncVariantRollup(): the rollup copies the cheapest
// variant's labelI18n up into i18n.<lang>.unit, and can't copy what isn't
// there yet.
function applyTranslations(product, category) {
  product.i18n = translateFields({
    title: product.title,
    description: product.description,
    storageAdvice: product.storageAdvice,
  })
  // Reported to the seller as an honest "N% auto-translated" rather than
  // implying a clean translation happened — the same disclosure principle the
  // Fair Price Negotiator follows when it says "not enough comparable
  // listings yet" instead of projecting false confidence.
  product.translationCoverage = translationCoverage({ title: product.title, description: product.description })

  for (const variant of product.variants || []) {
    const bag = translateFields({ label: variant.label })
    variant.labelI18n = pickLang((lang) => bag[lang]?.label)
  }

  if (category) {
    const auto = translateFields({ name: category.name })
    product.categoryNameI18n = pickLang((lang) => category.i18n?.[lang]?.name || auto[lang]?.name)
  }
}

// { ta: value, hi: value, te: value }, dropping the languages that produced
// nothing. An empty string stored here would beat the English fallback in
// localizedField() and render as blank on the buyer's screen, which is worse
// than showing the English.
function pickLang(get) {
  return Object.fromEntries(TRANSLATION_TARGETS.map((lang) => [lang, get(lang)]).filter(([, value]) => value))
}

export async function create(req, res) {
  const { title, description, category } = req.body

  if (!title?.trim() || !description?.trim()) {
    return res.status(400).json({ error: req.t("errors.product.titleDescriptionRequired") })
  }

  const { category: resolvedCategory, error: categoryError } = await resolveCategory(category, req.t)
  if (categoryError) return res.status(400).json({ error: categoryError })

  const { variants, error: variantError } = parseVariants(req.body.variants, req.t)
  if (variantError) return res.status(400).json({ error: variantError })
  if (!variants) return res.status(400).json({ error: req.t("errors.product.variantsRequired") })

  const passportError = validatePassportFields(req.body, req.t)
  if (passportError) return res.status(400).json({ error: passportError })

  const imageError = validateImages(req.files, req.t)
  if (imageError) return res.status(400).json({ error: imageError })
  if ((req.files?.length || 0) > MAX_IMAGES) {
    return res.status(400).json({ error: req.t("errors.product.tooManyImages", { max: MAX_IMAGES }) })
  }

  // Images go to GridFS first. If the save below then fails validation, those
  // blobs would be orphaned with nothing referencing them — so the whole tail
  // is wrapped and the uploads are cleaned up on failure.
  const images = req.files?.length ? await storeImages(req.files) : []

  let product
  try {
    product = new Product({
      owner: req.userId,
      title: title.trim(),
      description: description.trim(),
      category: resolvedCategory._id,
      categoryName: resolvedCategory.name,
      variants,
      images,
      // Placeholders so required-field validation passes; syncVariantRollup
      // overwrites all four from the variant array immediately below.
      price: 0,
      unit: "",
      quantity: 0,
    })
    applyPassport(product, req.body)
    applyTranslations(product, resolvedCategory)
    syncVariantRollup(product)

    product.embedding = await computeProductEmbedding(product)
    await product.save()
  } catch (err) {
    await Promise.all(images.map((id) => deleteFile(id).catch(() => {})))
    throw err
  }

  await logEvent("product_created", req.userId, { productId: product._id, title: product.title })

  const { embedding: _omit, ...payload } = product.toObject()
  res.status(201).json({ product: payload })
}

export async function update(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t("errors.product.notFound") })

  const product = await Product.findOne({ _id: req.params.id, owner: req.userId })
  if (!product) return res.status(404).json({ error: req.t("errors.product.notFound") })

  const { title, description, category, removeImages } = req.body

  let resolvedCategory
  if (category !== undefined) {
    const result = await resolveCategory(category, req.t)
    if (result.error) return res.status(400).json({ error: result.error })
    resolvedCategory = result.category
  }

  const { variants, error: variantError } = parseVariants(req.body.variants, req.t)
  if (variantError) return res.status(400).json({ error: variantError })

  // Passport fields are validated as a whole only when one of them is being
  // changed — a partial PUT that only touches price shouldn't have to
  // re-send the entire passport.
  const passportKeys = [
    "farmName",
    "village",
    "district",
    "state",
    "harvestDate",
    "irrigationMethod",
    "fertilizerUsed",
    "pesticideStatus",
    "certification",
    "shelfLifeDays",
    "storageAdvice",
  ]
  const touchingPassport = passportKeys.some((k) => req.body[k] !== undefined)
  if (touchingPassport) {
    const merged = { ...product.toObject(), ...Object.fromEntries(passportKeys.filter((k) => req.body[k] !== undefined).map((k) => [k, req.body[k]])) }
    const passportError = validatePassportFields(merged, req.t)
    if (passportError) return res.status(400).json({ error: passportError })
  }

  const imageError = validateImages(req.files, req.t)
  if (imageError) return res.status(400).json({ error: imageError })

  if (title !== undefined) product.title = title.trim()
  if (description !== undefined) product.description = description.trim()
  if (resolvedCategory) {
    product.category = resolvedCategory._id
    product.categoryName = resolvedCategory.name
  }
  if (variants) product.variants = variants
  applyPassport(product, req.body)

  // Removing a photo: ids arrive as a comma-separated string (multipart form
  // data has no array type). Filtered against the product's own image list so
  // a crafted request can't delete another listing's blobs.
  let removedIds = []
  if (removeImages) {
    const requested = String(removeImages).split(",").map((s) => s.trim()).filter(Boolean)
    removedIds = product.images.filter((id) => requested.includes(String(id)))
    product.images = product.images.filter((id) => !requested.includes(String(id)))
  }

  if (req.files?.length) {
    if (product.images.length + req.files.length > MAX_IMAGES) {
      return res.status(400).json({
        error: req.t("errors.product.tooManyImagesExisting", { max: MAX_IMAGES, current: product.images.length }),
      })
    }
    product.images = [...product.images, ...(await storeImages(req.files))]
  }

  // Re-translate on the same trigger as the embedding, plus a variant edit —
  // a renamed pack size ("1 kg" -> "500 g") changes text a buyer reads, even
  // though it moves nothing the embedding cares about. Skipping it on a pure
  // stock edit isn't just an optimisation: it keeps a translation stable
  // across unrelated saves.
  const textChanged = title !== undefined || description !== undefined || req.body.storageAdvice !== undefined
  if (textChanged || variants || resolvedCategory !== undefined) {
    applyTranslations(product, resolvedCategory)
  }

  syncVariantRollup(product)

  // Only re-embed when a field that actually feeds the embedding changed —
  // re-running the model on a pure price/stock edit is pointless work.
  const embeddingInputChanged =
    title !== undefined || description !== undefined || resolvedCategory !== undefined || touchingPassport
  if (embeddingInputChanged) {
    product.embedding = await computeProductEmbedding(product)
  }

  await product.save()

  // Blobs are deleted only after the document that referenced them is safely
  // saved — the reverse order would delete an image and then fail to persist
  // its removal, leaving a listing pointing at bytes that no longer exist.
  await Promise.all(removedIds.map((id) => deleteFile(id).catch(() => {})))

  const { embedding: _omit, ...payload } = product.toObject()
  res.json({ product: payload })
}

export async function remove(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t("errors.product.notFound") })

  const product = await Product.findOne({ _id: req.params.id, owner: req.userId })
  if (!product) return res.status(404).json({ error: req.t("errors.product.notFound") })

  await product.deleteOne()
  await Promise.all(product.images.map((id) => deleteFile(id).catch(() => {})))

  res.status(204).end()
}
