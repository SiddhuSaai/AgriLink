import mongoose from "mongoose"
import { Product } from "../models/Product.js"
import { Order } from "../models/Order.js"
import { Event } from "../models/Event.js"

async function activityLast7Days(ownerId) {
  const [eventStats] = await Event.aggregate([
    { $match: { owner: ownerId } },
    {
      $facet: {
        byType: [{ $group: { _id: "$type", count: { $sum: 1 } } }],
        last7Days: [
          { $match: { createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } } },
          { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ])
  return {
    byType: Object.fromEntries((eventStats?.byType || []).map((s) => [s._id, s.count])),
    last7Days: eventStats?.last7Days || [],
  }
}

// One $facet per collection: several sub-pipelines (grouping, counting,
// bucketing) computed in a single aggregation round trip instead of N
// separate queries — the aggregation-framework half of the Atlas story.
async function farmerDashboard(ownerId) {
  const [productStats] = await Product.aggregate([
    { $match: { owner: ownerId } },
    {
      $facet: {
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        total: [{ $count: "count" }],
        lowStock: [
          { $match: { quantity: { $lt: 5 } } },
          { $project: { title: 1, quantity: 1 } },
          { $limit: 10 },
        ],
      },
    },
  ])

  const [orderStats] = await Order.aggregate([
    { $match: { farmer: ownerId } },
    {
      $facet: {
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        total: [{ $count: "count" }],
        revenue: [{ $match: { status: "delivered" } }, { $group: { _id: null, total: { $sum: "$totalAmount" } } }],
        bestSellers: [
          { $unwind: "$items" },
          {
            $group: {
              _id: "$items.product",
              title: { $first: "$items.title" },
              unitsSold: { $sum: "$items.quantity" },
            },
          },
          { $sort: { unitsSold: -1 } },
          { $limit: 5 },
        ],
      },
    },
  ])

  return {
    role: "farmer",
    products: {
      total: productStats?.total?.[0]?.count || 0,
      byStatus: Object.fromEntries((productStats?.byStatus || []).map((s) => [s._id, s.count])),
      lowStock: productStats?.lowStock || [],
    },
    orders: {
      total: orderStats?.total?.[0]?.count || 0,
      byStatus: Object.fromEntries((orderStats?.byStatus || []).map((s) => [s._id, s.count])),
    },
    revenue: orderStats?.revenue?.[0]?.total || 0,
    bestSellers: orderStats?.bestSellers || [],
    activity: await activityLast7Days(ownerId),
  }
}

async function buyerDashboard(ownerId) {
  const [orderStats] = await Order.aggregate([
    { $match: { buyer: ownerId } },
    {
      $facet: {
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        total: [{ $count: "count" }],
        totalSpent: [{ $group: { _id: null, total: { $sum: "$totalAmount" } } }],
      },
    },
  ])

  return {
    role: "buyer",
    orders: {
      total: orderStats?.total?.[0]?.count || 0,
      byStatus: Object.fromEntries((orderStats?.byStatus || []).map((s) => [s._id, s.count])),
    },
    totalSpent: orderStats?.totalSpent?.[0]?.total || 0,
    activity: await activityLast7Days(ownerId),
  }
}

export async function dashboard(req, res) {
  const ownerId = new mongoose.Types.ObjectId(req.userId)
  const data = req.userRole === "farmer" ? await farmerDashboard(ownerId) : await buyerDashboard(ownerId)
  res.json(data)
}
