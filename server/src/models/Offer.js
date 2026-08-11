import mongoose from "mongoose"

export const OFFER_STATUSES = ["pending", "accepted", "rejected"]

// A buyer's counter-price proposal on a listing — the "AI Fair Price
// Negotiator." fairPrice/reasoning are computed once at creation (see
// lib/fairPrice.js) and snapshotted here, same reasoning as Order.items
// snapshotting title/price: a later product-price edit must never
// retroactively change what was actually shown to either party.
const offerSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    productTitle: { type: String, required: true },
    // Snapshotted alongside productTitle for the same reason, and separately
    // from the live product's own i18n: accepting this offer creates a real
    // Order whose line item snapshots these again, so both parties keep seeing
    // the listing named exactly as it was named when the offer was made.
    productTitleI18n: { ta: String, hi: String, te: String },
    // The specific pack size being negotiated over — an offer on "2 kg" is a
    // different proposition to one on "1 kg", and the fair-price comparison
    // has to be against the price of the variant actually selected.
    variantId: { type: mongoose.Schema.Types.ObjectId },
    unit: { type: String, required: true },
    unitI18n: { ta: String, hi: String, te: String },
    listedPrice: { type: Number, required: true },
    offeredPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    // Collected at offer time, not a separate checkout step — Order.deliveryAddress
    // is required, and accepting an offer creates a real Order directly (see
    // offers.controller.js), so there's no later checkout screen to collect it on.
    deliveryAddress: { type: String, required: true, trim: true },
    fairPrice: { type: Number, required: true },
    reasoning: { type: String, required: true },
    status: { type: String, enum: OFFER_STATUSES, default: "pending", index: true },
    // Set only when accepted — the real Order this offer turned into.
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
  },
  { timestamps: true }
)

export const Offer = mongoose.model("Offer", offerSchema)
