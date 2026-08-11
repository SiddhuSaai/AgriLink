import mongoose from "mongoose"

// The unit in the cart is a (product, variant) pair, not a product: "Carrot
// 1 kg" and "Carrot 2 kg" are separate lines with separate stock, so the same
// product can legitimately appear twice.
const cartItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
)

// One cart per buyer — `owner` is unique rather than this being keyed off
// the User document directly, so cart reads/writes stay a separate resource
// with its own REST surface instead of bloating the User model.
const cartSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
    // The buyer's typed-in promo code, kept as the code string only — never
    // the discount amount, which depends on the current subtotal and has to
    // be recomputed on every read (see cart.controller.js summarize()). A
    // code that's no longer valid (order dropped below its minimum, it
    // expired) stays here rather than being silently cleared, so the cart can
    // tell the buyer why it isn't discounting right now instead of the code
    // just vanishing with no explanation.
    couponCode: { type: String, default: null },
  },
  { timestamps: true }
)

export const Cart = mongoose.model("Cart", cartSchema)
