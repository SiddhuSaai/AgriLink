import mongoose from "mongoose"

// Plain (non-timeseries) collection, deliberately: change streams drive the
// live dashboard feed and we don't want that mechanism entangled with a
// timeseries collection's own change-stream quirks. Also doubles as the
// source for the aggregation-pipeline dashboard stats.
const eventSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: [
        "signup",
        "login",
        "upload",
        "chat",
        "search",
        "product_created",
        "order_placed",
        "order_status",
        "farmer_verified",
        "farmer_unverified",
        "product_moderated",
        "offer_made",
        "offer_accepted",
        "offer_rejected",
        "category_created",
        "category_updated",
        "category_deleted",
        "banner_created",
        "banner_updated",
        "banner_deleted",
        "coupon_created",
        "coupon_updated",
        "coupon_deleted",
      ],
      required: true,
      index: true,
    },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
)

export const Event = mongoose.model("Event", eventSchema)

export async function logEvent(type, owner, meta = {}) {
  return Event.create({ type, owner, meta })
}
