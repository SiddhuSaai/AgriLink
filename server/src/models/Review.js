import mongoose from "mongoose"

const reviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Reviews aren't free-floating — must reference the delivered order that
    // makes them legitimate (see reviews.controller.js). Also enforces "one
    // review per product per order" via the unique index below.
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
)

reviewSchema.index({ order: 1, product: 1 }, { unique: true })

export const Review = mongoose.model("Review", reviewSchema)
