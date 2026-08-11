import mongoose from "mongoose"
import { Category, slugify } from "../models/Category.js"
import { Product } from "../models/Product.js"
import { uploadBuffer, deleteFile, streamImageTo, sendImageNotFound } from "../lib/gridfs.js"
import { logEvent } from "../models/Event.js"
import { translateFields } from "../lib/translate.js"
import { TRANSLATION_TARGETS } from "../i18n/index.js"

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/svg+xml"]

// A starter taxonomy the admin can insert with one click from the Categories
// page. Deliberately NOT auto-seeded on boot or on install — the platform
// starting empty is an explicit product requirement, so this only ever runs
// when an admin actively asks for it, and it skips anything already present so
// it can't clobber a curated list.
export const STARTER_CATEGORIES = [
  { name: "Fruits", icon: "Apple", sortOrder: 10 },
  { name: "Vegetables", icon: "Carrot", sortOrder: 20 },
  { name: "Grains", icon: "Wheat", sortOrder: 30 },
  { name: "Dairy", icon: "Milk", sortOrder: 40 },
  { name: "Organic", icon: "Leaf", sortOrder: 50 },
  { name: "Seeds", icon: "Sprout", sortOrder: 60 },
  { name: "Spices", icon: "Flame", sortOrder: 70 },
]

// Category names are the most-read dynamic text in the storefront (home rail,
// drawer grid, filter chips, every seller's dropdown), so they're translated
// on write and the WHOLE translation bag ships to the client — switching
// language then re-renders instantly instead of refetching. See
// packages/shared/src/i18n/content.js.
//
// Auto-translation from the glossary is the floor, not the ceiling: an admin
// can override any of the three by hand (the Categories form has a
// Translations section), and an override always wins. There are only a couple
// of dozen categories and they're permanent, so a two-minute hand-correction
// on the label a hundred thousand buyers read is worth it.
//
// `slug` is deliberately absent from all of this — it's the URL key
// (/?category=leafy-greens) and the value products are filtered by, so it
// stays stable and identical in every language.
function autoTranslate(category) {
  return translateFields({ name: category.name, description: category.description })
}

// Merges hand-typed overrides from the admin form over the machine
// translation. Arrives as flat multipart fields (i18n_ta_name,
// i18n_hi_description, …) because FormData — needed for the image upload on
// the same request — can't express a nested object.
//
// A blank field is treated as "no override", not as "clear it": the client
// drops empty inputs before building the FormData, so an admin editing only
// the sort order can never silently wipe a translation they never saw.
function applyTranslationOverrides(auto, body) {
  const merged = { ...auto }
  for (const lang of TRANSLATION_TARGETS) {
    for (const field of ["name", "description"]) {
      const value = body[`i18n_${lang}_${field}`]
      if (typeof value !== "string" || !value.trim()) continue
      merged[lang] = { ...(merged[lang] || {}), [field]: value.trim() }
    }
  }
  return merged
}

function toPublic(category, productCount) {
  return {
    _id: category._id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    image: category.image,
    icon: category.icon,
    sortOrder: category.sortOrder,
    active: category.active,
    // Plain object, not the Mongoose subdocument — a .lean() result and a
    // live document must serialise identically here, since list() uses lean()
    // and create()/update() don't.
    i18n: category.i18n ? JSON.parse(JSON.stringify(category.i18n)) : {},
    ...(productCount !== undefined ? { productCount } : {}),
  }
}

// Public — drives the buyer storefront rail and the seller's product-form
// dropdown. Inactive categories are hidden unless an admin explicitly asks for
// them (?all=true on the admin route below).
export async function list(req, res) {
  const categories = await Category.find({ active: true }).sort({ sortOrder: 1, name: 1 }).lean()
  res.json({ categories: categories.map((c) => toPublic(c)) })
}

export async function getImage(req, res) {
  if (!mongoose.isValidObjectId(req.params.fileId)) return sendImageNotFound(res)
  streamImageTo(res, new mongoose.Types.ObjectId(req.params.fileId))
}

// ---------------------------------------------------------------- admin only

// Includes inactive categories and a live product count per category, so the
// admin can see what a delete would actually affect before attempting it.
export async function adminList(req, res) {
  const categories = await Category.find({}).sort({ sortOrder: 1, name: 1 }).lean()

  const counts = await Product.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }])
  const countById = new Map(counts.map((c) => [String(c._id), c.count]))

  res.json({ categories: categories.map((c) => toPublic(c, countById.get(String(c._id)) || 0)) })
}

export async function create(req, res) {
  const { name, description, icon, sortOrder } = req.body
  if (!name || !name.trim()) return res.status(400).json({ error: req.t("errors.category.nameRequired") })

  const slug = slugify(name)
  if (!slug) return res.status(400).json({ error: req.t("errors.category.nameInvalid") })

  if (req.file && !ALLOWED_IMAGE_TYPES.includes(req.file.mimetype)) {
    return res.status(400).json({ error: req.t("errors.category.imageType") })
  }

  // Checked before the upload so a duplicate doesn't leave an orphaned blob.
  const clash = await Category.findOne({ slug })
  if (clash) return res.status(409).json({ error: req.t("errors.category.duplicateNamed", { name: clash.name }) })

  const image = req.file ? await uploadBuffer(req.file.buffer, req.file.originalname, req.file.mimetype) : null

  const fields = {
    name: name.trim(),
    slug,
    description: (description || "").trim(),
    icon: (icon || "Leaf").trim(),
    sortOrder: Number(sortOrder) || 0,
    image,
  }

  let category
  try {
    category = await Category.create({
      ...fields,
      i18n: applyTranslationOverrides(autoTranslate(fields), req.body),
    })
  } catch (err) {
    if (image) await deleteFile(image).catch(() => {})
    if (err.code === 11000) return res.status(409).json({ error: req.t("errors.category.duplicate") })
    throw err
  }

  await logEvent("category_created", req.userId, { categoryId: category._id, name: category.name })
  res.status(201).json({ category: toPublic(category, 0) })
}

export async function update(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t("errors.category.notFound") })

  const category = await Category.findById(req.params.id)
  if (!category) return res.status(404).json({ error: req.t("errors.category.notFound") })

  const { name, description, icon, sortOrder, active, removeImage } = req.body

  if (req.file && !ALLOWED_IMAGE_TYPES.includes(req.file.mimetype)) {
    return res.status(400).json({ error: req.t("errors.category.imageType") })
  }

  let renamed = false
  if (name !== undefined) {
    if (!name.trim()) return res.status(400).json({ error: req.t("errors.category.nameRequired") })
    const slug = slugify(name)
    if (!slug) return res.status(400).json({ error: req.t("errors.category.nameInvalid") })
    if (slug !== category.slug) {
      const clash = await Category.findOne({ slug, _id: { $ne: category._id } })
      if (clash) return res.status(409).json({ error: req.t("errors.category.duplicateNamed", { name: clash.name }) })
      category.slug = slug
    }
    renamed = category.name !== name.trim()
    category.name = name.trim()
  }

  const descriptionChanged = description !== undefined && category.description !== description.trim()
  if (description !== undefined) category.description = description.trim()
  if (icon !== undefined) category.icon = icon.trim() || "Leaf"
  if (sortOrder !== undefined) category.sortOrder = Number(sortOrder) || 0
  // Multipart form data has no boolean type — everything arrives as a string.
  if (active !== undefined) category.active = active !== "false" && active !== false

  const previousImage = category.image
  let imageToDelete = null
  if (removeImage === "true" || removeImage === true) {
    imageToDelete = previousImage
    category.image = null
  }
  if (req.file) {
    category.image = await uploadBuffer(req.file.buffer, req.file.originalname, req.file.mimetype)
    // Replacing an image orphans the old blob otherwise — it would sit in the
    // 512MB free-tier quota with nothing referencing it.
    if (previousImage) imageToDelete = previousImage
  }

  // Re-derive the machine translation only when the source text actually
  // changed — re-running it on an unrelated edit (a sort-order tweak, an image
  // swap) would silently overwrite an admin's hand-corrected translation with
  // the glossary's version. Overrides sent on THIS request are applied either
  // way, since that's the admin deliberately typing one.
  const sourceChanged = renamed || descriptionChanged
  const auto = sourceChanged ? autoTranslate(category) : JSON.parse(JSON.stringify(category.i18n || {}))
  category.i18n = applyTranslationOverrides(auto, req.body)

  await category.save()

  // Denormalized label on every product in this category. Without this, a
  // rename would leave old listings showing (and being full-text searched
  // under) the previous name forever. One updateMany, not a per-product loop.
  //
  // The translated names ride along in the same write for exactly the same
  // reason — Product.categoryNameI18n is denormalized off this document, so a
  // rename that didn't cascade both would leave a listing showing the new
  // English name next to the old Tamil one.
  if (renamed || sourceChanged) {
    await Product.updateMany(
      { category: category._id },
      {
        $set: {
          categoryName: category.name,
          categoryNameI18n: Object.fromEntries(
            TRANSLATION_TARGETS.map((lang) => [lang, category.i18n?.[lang]?.name]).filter(([, value]) => value)
          ),
        },
      }
    )
  }

  if (imageToDelete) await deleteFile(imageToDelete).catch(() => {})

  await logEvent("category_updated", req.userId, { categoryId: category._id, name: category.name })
  res.json({ category: toPublic(category) })
}

// Refuses to delete a category that products still reference — that would
// orphan those listings behind a dangling ObjectId, and they'd vanish from
// every category-filtered view with no way for the farmer to fix them. The
// admin is told exactly how many are affected and pointed at deactivation,
// which achieves the same "hide it" outcome without breaking data.
export async function remove(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t("errors.category.notFound") })

  const category = await Category.findById(req.params.id)
  if (!category) return res.status(404).json({ error: req.t("errors.category.notFound") })

  const inUse = await Product.countDocuments({ category: category._id })
  if (inUse > 0) {
    // The server translator has no plural engine (unlike the client's), so the
    // CLDR category is picked here — one/other covers all four languages.
    const key = inUse === 1 ? "errors.category.inUse_one" : "errors.category.inUse_other"
    return res.status(409).json({
      error: req.t(key, { count: inUse, name: category.name }),
      productCount: inUse,
    })
  }

  if (category.image) await deleteFile(category.image).catch(() => {})
  await category.deleteOne()

  await logEvent("category_deleted", req.userId, { categoryId: category._id, name: category.name })
  res.status(204).end()
}

// One-click starter taxonomy for a brand-new platform. Idempotent: skips any
// name that already exists, so it can't duplicate or overwrite a curated list.
export async function seedStarter(req, res) {
  const existing = await Category.find({}).select("slug").lean()
  const taken = new Set(existing.map((c) => c.slug))

  const toCreate = STARTER_CATEGORIES.filter((c) => !taken.has(slugify(c.name))).map((c) => ({
    name: c.name,
    slug: slugify(c.name),
    icon: c.icon,
    sortOrder: c.sortOrder,
    description: "",
    // Translated on insert like any other category — the starter set is
    // admin-initiated, so it goes through the same pipeline rather than
    // shipping seven English-only labels the buyer rail can never localise.
    i18n: translateFields({ name: c.name }),
  }))

  if (!toCreate.length) {
    return res.json({ created: 0, message: req.t("messages.category.starterAllExist") })
  }

  const created = await Category.insertMany(toCreate)
  await logEvent("category_created", req.userId, { starter: true, count: created.length })

  res.status(201).json({ created: created.length, categories: created.map((c) => toPublic(c, 0)) })
}
