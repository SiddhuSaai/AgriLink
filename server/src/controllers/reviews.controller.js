import mongoose from "mongoose"
import { Review } from "../models/Review.js"
import { Order } from "../models/Order.js"
import { Product } from "../models/Product.js"

async function recomputeRating(productId) {
  const stats = await Review.aggregate([
    { $match: { product: productId } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ])
  const { avg = 0, count = 0 } = stats[0] || {}
  await Product.updateOne({ _id: productId }, { ratingAvg: avg, ratingCount: count })
}

export async function listForProduct(req, res) {
  const reviews = await Review.find({ product: req.params.productId }).populate("buyer", "name").sort({ createdAt: -1 })
  res.json({ reviews })
}

// Reviews aren't free-floating: only for a product in one of the reviewer's
// own delivered orders — the "verification system" spirit for reviews.
export async function create(req, res) {
  const { productId, orderId, rating, comment } = req.body
  if (!productId || !orderId || rating == null) {
    return res.status(400).json({ error: req.t("errors.review.fieldsRequired") })
  }
  if (rating < 1 || rating > 5) return res.status(400).json({ error: req.t("errors.review.invalidRating") })

  const order = await Order.findOne({ _id: orderId, buyer: req.userId, status: "delivered" })
  if (!order) return res.status(400).json({ error: req.t("errors.review.notDelivered") })

  const purchased = order.items.some((i) => String(i.product) === String(productId))
  if (!purchased) return res.status(400).json({ error: req.t("errors.review.notInOrder") })

  let review
  try {
    review = await Review.create({ product: productId, buyer: req.userId, order: orderId, rating, comment })
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: req.t("errors.review.duplicate") })
    throw err
  }

  await recomputeRating(new mongoose.Types.ObjectId(productId))
  res.status(201).json({ review })
}

export async function remove(req, res) {
  const review = await Review.findOne({ _id: req.params.id, buyer: req.userId })
  if (!review) return res.status(404).json({ error: req.t("errors.review.notFound") })

  const productId = review.product
  await review.deleteOne()
  await recomputeRating(productId)

  res.status(204).end()
}
