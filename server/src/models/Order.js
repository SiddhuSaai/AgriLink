import mongoose from "mongoose"

export const ORDER_STATUSES = ["pending", "accepted", "packed", "out_for_delivery", "delivered", "rejected"]

// The fulfilment path a farmer can actually walk an order along. Enforced in
// orders.controller.js so an order can't jump from "pending" straight to
// "delivered", or crawl backwards out of a terminal state. `rejected` is only
// reachable before the goods are on their way — once it's out for delivery,
// cancelling would mean restoring stock that has physically left the farm.
export const ALLOWED_TRANSITIONS = {
  pending: ["accepted", "rejected"],
  accepted: ["packed", "rejected"],
  packed: ["out_for_delivery", "rejected"],
  out_for_delivery: ["delivered"],
  delivered: [],
  rejected: [],
}

export function isTerminal(status) {
  return ALLOWED_TRANSITIONS[status]?.length === 0
}

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    // Which pack size was bought. Kept as an id (to restore the right stock on
    // rejection) AND as a label snapshot — a seller can rename or delete a
    // variant later, and a past invoice must still say what was actually sold.
    variantId: { type: mongoose.Schema.Types.ObjectId },
    variantLabel: { type: String },
    // Snapshotted at checkout — a later edit to the product must never
    // retroactively change the price/title on a past order.
    title: { type: String, required: true },
    // The translations are snapshotted for exactly the same reason the title
    // is, and have to be: reading them off the live product at render time
    // would let a re-translation (or a product edit, or a deletion) rewrite
    // what a past order says it contained. A buyer who ordered in Tamil sees
    // their order history in Tamil forever, frozen at purchase time.
    titleI18n: { ta: String, hi: String, te: String },
    variantLabelI18n: { ta: String, hi: String, te: String },
    price: { type: Number, required: true },
    // The struck-through price at time of purchase, so an order history can
    // show what the buyer actually saved rather than recomputing it against a
    // price that has since moved.
    mrp: { type: Number },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
)

// A cart spanning multiple farmers is split into one Order per farmer at
// checkout (see orders.controller.js) — a farmer only ever sees orders for
// their own products, never bundled with another farmer's items.
const orderSchema = new mongoose.Schema(
  {
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    items: { type: [orderItemSchema], required: true },
    // Post-discount — the amount actually owed for this farmer's share of the
    // checkout. `subtotal` is the pre-discount line-item sum, kept alongside
    // it so an order's own history can show "you saved ₹X" without having to
    // re-derive it from items later (a coupon can be edited or deleted after
    // the fact; this order must keep saying what actually happened).
    subtotal: { type: Number },
    totalAmount: { type: Number, required: true },
    // Snapshotted from the cart's applied coupon at checkout, same reasoning
    // as titleI18n above: the Coupon document can be edited or deleted later,
    // and a past order must keep saying what code was used and what it saved
    // — not silently reflect the coupon's current state.
    couponCode: { type: String },
    couponDiscount: { type: Number },
    status: { type: String, enum: ORDER_STATUSES, default: "pending", index: true },
    deliveryAddress: { type: String, required: true, trim: true },
  },
  { timestamps: true }
)

export const Order = mongoose.model("Order", orderSchema)
