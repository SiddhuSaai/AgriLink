import mongoose from "mongoose"

// A marketing slide for the buyer storefront's hero carousel — deliberately
// image-only (no title/body/CTA fields): the visual itself is the whole
// message, chosen and cropped by whoever's promoting it, not assembled from
// a template. `product` is the only interactive behavior a banner can have —
// optional, since not every promotional image is about one specific listing
// (a seasonal/brand image with nothing to click through to is legitimate).
const bannerSchema = new mongoose.Schema(
  {
    image: { type: mongoose.Schema.Types.ObjectId, required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
    sortOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
)

bannerSchema.index({ active: 1, sortOrder: 1 })

export const Banner = mongoose.model("Banner", bannerSchema)
