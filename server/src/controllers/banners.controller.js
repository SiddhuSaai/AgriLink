import mongoose from "mongoose"
import { Banner } from "../models/Banner.js"
import { Product } from "../models/Product.js"
import { uploadBuffer, deleteFile, streamImageTo, sendImageNotFound } from "../lib/gridfs.js"
import { logEvent } from "../models/Event.js"

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]

function toPublic(banner) {
  return {
    _id: banner._id,
    image: banner.image,
    product: banner.product,
    sortOrder: banner.sortOrder,
    active: banner.active,
  }
}

// Public — the buyer storefront's hero carousel. Only what's needed to render
// an image and, optionally, link it: no title/body text lives on a banner at
// all, so there's nothing else for this response to carry.
export async function list(req, res) {
  const banners = await Banner.find({ active: true }).sort({ sortOrder: 1, createdAt: -1 }).lean()
  res.json({ banners: banners.map(toPublic) })
}

export async function getImage(req, res) {
  if (!mongoose.isValidObjectId(req.params.fileId)) return sendImageNotFound(res)
  streamImageTo(res, new mongoose.Types.ObjectId(req.params.fileId))
}

// ---------------------------------------------------------------- admin only

// Includes inactive banners, and the linked product's display fields (title,
// price, a thumbnail) so the admin list can show what each banner promotes
// without a second round trip per row.
export async function adminList(req, res) {
  const banners = await Banner.find({})
    .sort({ sortOrder: 1, createdAt: -1 })
    .populate("product", "title price images")
    .lean()
  res.json({ banners: banners.map((b) => ({ ...toPublic(b), product: b.product || null })) })
}

async function resolveProduct(productId, t) {
  if (productId === undefined || productId === null || productId === "") return { product: null }
  if (!mongoose.isValidObjectId(productId)) return { error: t("errors.banner.productMissing") }
  const product = await Product.findById(productId).select("_id status").lean()
  if (!product) return { error: t("errors.banner.productMissing") }
  return { product: product._id }
}

export async function create(req, res) {
  if (!req.file) return res.status(400).json({ error: req.t("errors.banner.imageRequired") })
  if (!ALLOWED_IMAGE_TYPES.includes(req.file.mimetype)) {
    return res.status(400).json({ error: req.t("errors.banner.imageType") })
  }

  const { error, product } = await resolveProduct(req.body.product, req.t)
  if (error) return res.status(400).json({ error })

  const image = await uploadBuffer(req.file.buffer, req.file.originalname, req.file.mimetype)

  let banner
  try {
    banner = await Banner.create({
      image,
      product,
      sortOrder: Number(req.body.sortOrder) || 0,
    })
  } catch (err) {
    await deleteFile(image).catch(() => {})
    throw err
  }

  await logEvent("banner_created", req.userId, { bannerId: banner._id, product: banner.product })
  res.status(201).json({ banner: toPublic(banner) })
}

export async function update(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t("errors.banner.notFound") })

  const banner = await Banner.findById(req.params.id)
  if (!banner) return res.status(404).json({ error: req.t("errors.banner.notFound") })

  if (req.file && !ALLOWED_IMAGE_TYPES.includes(req.file.mimetype)) {
    return res.status(400).json({ error: req.t("errors.banner.imageType") })
  }

  // "product" present in the body (including an empty string) means "set it,
  // possibly to unlinked" — absent means "leave whatever it already is alone".
  if (req.body.product !== undefined) {
    const { error, product } = await resolveProduct(req.body.product, req.t)
    if (error) return res.status(400).json({ error })
    banner.product = product
  }
  if (req.body.sortOrder !== undefined) banner.sortOrder = Number(req.body.sortOrder) || 0
  // Multipart form data has no boolean type — everything arrives as a string.
  if (req.body.active !== undefined) banner.active = req.body.active !== "false" && req.body.active !== false

  const previousImage = banner.image
  let imageToDelete = null
  if (req.file) {
    banner.image = await uploadBuffer(req.file.buffer, req.file.originalname, req.file.mimetype)
    imageToDelete = previousImage
  }

  await banner.save()
  if (imageToDelete) await deleteFile(imageToDelete).catch(() => {})

  await logEvent("banner_updated", req.userId, { bannerId: banner._id })
  res.json({ banner: toPublic(banner) })
}

export async function remove(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: req.t("errors.banner.notFound") })

  const banner = await Banner.findById(req.params.id)
  if (!banner) return res.status(404).json({ error: req.t("errors.banner.notFound") })

  await banner.deleteOne()
  if (banner.image) await deleteFile(banner.image).catch(() => {})

  await logEvent("banner_deleted", req.userId, { bannerId: banner._id })
  res.status(204).end()
}
