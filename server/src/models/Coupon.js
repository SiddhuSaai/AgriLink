import mongoose from "mongoose"

export const COUPON_TYPES = ["percent", "flat"]

// Admin-managed promo codes. A buyer types a code into the cart; everything
// about whether it's honoured — active, not expired, order meets the minimum,
// redemptions remain — is decided here and re-checked at checkout, never
// trusted from the client. See lib/coupons.js for the shared validation/math
// used by both the cart (preview) and checkout (the real, transactional
// redemption).
const couponSchema = new mongoose.Schema(
  {
    // Stored uppercase so "welcome10" and "WELCOME10" are the same code —
    // buyers don't reliably match case when typing one in.
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, trim: true, default: "" },
    type: { type: String, enum: COUPON_TYPES, required: true },
    // percent: 1-90 (a "100% off" coupon is a bug, not a promotion).
    // flat: a rupee amount, capped at the order subtotal at redemption time
    // so a coupon can never push a total below zero.
    value: { type: Number, required: true, min: 0 },
    // Subtotal the cart must reach before this code is even offered — lets a
    // "₹100 off orders over ₹999" coupon exist without a separate mechanism.
    minOrderValue: { type: Number, min: 0, default: 0 },
    // Only meaningful for type: "percent" — caps an otherwise-unbounded
    // percentage discount on a large order. Ignored for type: "flat", where
    // `value` already is the cap.
    maxDiscount: { type: Number, min: 0 },
    // Absent = unlimited. Present = a hard ceiling on total redemptions,
    // enforced with a compare-and-set at checkout (see orders.controller.js)
    // so two buyers racing for the last redemption can't both win.
    usageLimit: { type: Number, min: 1 },
    timesUsed: { type: Number, default: 0 },
    expiresAt: { type: Date },
    // Soft disable, same pattern as Category/Banner — an admin can turn a
    // code off without losing its redemption history.
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
)

export const Coupon = mongoose.model("Coupon", couponSchema)
