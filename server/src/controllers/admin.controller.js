import { User } from "../models/User.js"
import { Product, PRODUCT_STATUSES } from "../models/Product.js"
import { Order } from "../models/Order.js"
import { logEvent } from "../models/Event.js"

export async function listUsers(req, res) {
  const { role } = req.query
  const filter = role ? { role } : {}
  const users = await User.find(filter).select("-passwordHash").sort({ createdAt: -1 })
  res.json({ users })
}

export async function verifyFarmer(req, res) {
  const { verified } = req.body
  const farmer = await User.findOneAndUpdate(
    { _id: req.params.id, role: "farmer" },
    { verified: !!verified },
    { new: true }
  ).select("-passwordHash")
  if (!farmer) return res.status(404).json({ error: req.t("errors.admin.farmerNotFound") })

  await logEvent(verified ? "farmer_verified" : "farmer_unverified", farmer._id, { by: req.userId })
  res.json({ farmer })
}

// Unscoped — every farmer's listings, not just one user's. Admin's whole
// point is seeing across ownership boundaries.
export async function listProducts(req, res) {
  const { status } = req.query
  const filter = status ? { status } : {}
  const products = await Product.find(filter).sort({ createdAt: -1 }).populate("owner", "name phone email verified")
  res.json({ products })
}

export async function moderateProduct(req, res) {
  const { status } = req.body
  if (!PRODUCT_STATUSES.includes(status)) {
    // The enum values themselves stay English — they're what the client has to
    // send back, not display copy.
    return res.status(400).json({ error: req.t("errors.product.invalidStatus", { options: PRODUCT_STATUSES.join(", ") }) })
  }

  // Moderation sets status, never hard-deletes — keeps the record for the
  // audit trail (who listed what, and why it was rejected).
  const product = await Product.findByIdAndUpdate(req.params.id, { status }, { new: true })
  if (!product) return res.status(404).json({ error: req.t("errors.product.notFound") })

  await logEvent("product_moderated", product.owner, { productId: product._id, status, by: req.userId })
  res.json({ product })
}

// Platform-wide, unscoped by design — this is the admin's whole reason to
// exist as a separate role/route tree from the farmer/buyer dashboard.
export async function platformStats(req, res) {
  const [userStats] = await User.aggregate([
    {
      $facet: {
        byRole: [{ $group: { _id: "$role", count: { $sum: 1 } } }],
        unverifiedFarmers: [{ $match: { role: "farmer", verified: false } }, { $count: "count" }],
      },
    },
  ])

  const [productStats] = await Product.aggregate([
    {
      $facet: {
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        byCategory: [{ $group: { _id: "$category", count: { $sum: 1 } } }],
        total: [{ $count: "count" }],
      },
    },
  ])

  const [orderStats] = await Order.aggregate([
    {
      $facet: {
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        total: [{ $count: "count" }],
        gmv: [{ $match: { status: { $ne: "rejected" } } }, { $group: { _id: null, total: { $sum: "$totalAmount" } } }],
      },
    },
  ])

  res.json({
    users: {
      byRole: Object.fromEntries((userStats?.byRole || []).map((s) => [s._id, s.count])),
      unverifiedFarmers: userStats?.unverifiedFarmers?.[0]?.count || 0,
    },
    products: {
      total: productStats?.total?.[0]?.count || 0,
      byStatus: Object.fromEntries((productStats?.byStatus || []).map((s) => [s._id, s.count])),
      byCategory: Object.fromEntries((productStats?.byCategory || []).map((s) => [s._id, s.count])),
    },
    orders: {
      total: orderStats?.total?.[0]?.count || 0,
      byStatus: Object.fromEntries((orderStats?.byStatus || []).map((s) => [s._id, s.count])),
    },
    gmv: orderStats?.gmv?.[0]?.total || 0,
  })
}
