import mongoose from "mongoose"

export const PRODUCT_STATUSES = ["pending", "verified", "rejected"]

// "Crop Passport" fields — per-listing provenance/transparency, shown on the
// buyer-facing product page. Deliberately farmer-entered structured fields,
// not anything computed from a location/geocoding service (no such data
// exists in this MVP — see CLAUDE.md "Locked MVP scope" on farm location
// being cut). Freshness is derived from harvestDate at render time, not
// stored, so it's never stale.
export const IRRIGATION_METHODS = ["Drip", "Flood/Furrow", "Sprinkler", "Rain-fed"]
export const FERTILIZER_TYPES = ["Organic/Compost", "Synthetic", "Mixed", "None"]
export const PESTICIDE_STATUSES = ["Pesticide-free", "Organic-approved", "Conventional"]
export const CERTIFICATIONS = ["None", "Organic (NPOP)", "Organic (PGS-India)", "GlobalGAP", "FPO / FPC"]

export const MAX_VARIANTS = 6
export const MAX_IMAGES = 6

// A purchasable pack size — "1 kg", "2 kg", "500 g", "Crate of 12".
//
// Variants are the unit of sale, not the product: price and stock live HERE,
// not on the parent, because "Carrot 1 kg at ₹50" and "Carrot 2 kg at ₹90" are
// genuinely different things to buy with genuinely separate inventory. The
// parent's price/mrp/unit/quantity are recomputed from this array on every
// write (see syncVariantRollup) purely as a denormalized rollup, so browse,
// filtering, sorting and the Atlas Search pre-filters keep working against
// plain top-level scalars instead of needing an $elemMatch the vector index
// cannot pre-filter on.
// Machine translations of one field, written at save time by
// lib/translate.js. English is the source and is never stored in here — it's
// already on the parent field, and localizedField() on the client falls back
// to it whenever a target language is missing. See server/src/lib/translate.js
// for why this is stored on the document rather than translated on read.
function localizedString() {
  return { ta: { type: String, trim: true }, hi: { type: String, trim: true }, te: { type: String, trim: true } }
}

const variantSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    // Optional "was" price driving the strikethrough + discount badge. Only
    // ever stored when strictly greater than `price` — enforced in the
    // controller so a discount is never inferred or fabricated.
    mrp: { type: Number, min: 0 },
    quantity: { type: Number, required: true, min: 0 },
    // "1 kg" -> "1 கிலோ". Lives on the variant rather than in the parent's
    // i18n bag because a pack label belongs to its pack — the parent's
    // `unit` is only ever the cheapest variant's label, rolled up.
    labelI18n: localizedString(),
  },
  { _id: true }
)

const productSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    // Reference into the admin-managed Category collection, plus the category's
    // name denormalized alongside it. Both are needed and neither is redundant:
    // the ObjectId gives real referential integrity (a rename propagates, a
    // delete is refused while listings reference it), while `categoryName` is
    // what the Atlas Search text index and the embedding text actually consume
    // — Atlas Search indexes fields on this document, it cannot follow a join.
    // categories.controller.js keeps the two in sync on rename via updateMany.
    category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    categoryName: { type: String, required: true, trim: true },
    // The category's translated names, denormalized for exactly the same
    // reason `categoryName` itself is: the buyer product page renders the
    // category label without populating the join, and a rename has to cascade
    // here too. categories.controller.js updates both in the same updateMany.
    categoryNameI18n: localizedString(),

    variants: { type: [variantSchema], default: undefined },

    // ---- Denormalized rollup of `variants`. Never assign these by hand —
    // call syncVariantRollup(product). They exist so a marketplace query can
    // filter "under ₹100, in stock" with a plain indexable comparison.
    price: { type: Number, required: true, min: 0 }, //  cheapest variant's price
    mrp: { type: Number, min: 0 }, //                    cheapest variant's mrp, when on sale
    unit: { type: String, required: true, trim: true }, // cheapest variant's label
    quantity: { type: Number, required: true, min: 0 }, // total stock across all variants

    images: [{ type: mongoose.Schema.Types.ObjectId }],
    // "rejected" is the only status that actually hides a listing — a farmer's
    // product is never blocked waiting on admin review, admin moderation is a
    // real but non-blocking gate. See CLAUDE.md "Locked MVP scope".
    status: { type: String, enum: PRODUCT_STATUSES, default: "pending", index: true },
    // Target field for the Atlas Vector Search index on this collection —
    // computed from title + description + category + passport fields below,
    // see productSearch.js.
    embedding: { type: [Number], default: undefined },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },

    // ---- Crop Passport ----
    // Location is captured as discrete fields rather than one free-text blob so
    // the buyer page can render a proper labelled provenance table instead of a
    // string nobody can parse.
    farmName: { type: String, trim: true },
    village: { type: String, trim: true },
    district: { type: String, trim: true },
    state: { type: String, trim: true },
    // Derived from village/district/state on every write. Kept because this is
    // the field the Atlas Search text index and the embedding text already
    // reference — splitting the inputs above therefore needed no reindexing and
    // no new search-side code path.
    farmVillage: { type: String, trim: true },

    harvestDate: { type: Date },
    irrigationMethod: { type: String, enum: IRRIGATION_METHODS },
    fertilizerUsed: { type: String, enum: FERTILIZER_TYPES },
    pesticideStatus: { type: String, enum: PESTICIDE_STATUSES },
    certification: { type: String, enum: CERTIFICATIONS, default: "None" },
    shelfLifeDays: { type: Number, min: 0 },
    storageAdvice: { type: String, trim: true },

    // ---- Translations of everything above that is free prose ----
    // A seller types the listing in English (that's what the form and their
    // keyboard offer) but the buyer reading it may only read Tamil, Hindi or
    // Telugu. Written on every create/update by lib/translate.js, sent whole
    // to the client so switching language re-renders instantly without a
    // refetch. See packages/shared/src/i18n/content.js.
    //
    // Only free-prose fields are in here. The Crop Passport's closed
    // vocabularies (irrigationMethod, certification, …) are schema enums that
    // stay English at rest and get hand-written translations at render time —
    // see packages/shared/src/i18n/enums.js. Proper nouns (farmName, village,
    // district) are deliberately left untranslated: transliterating a place
    // or farm name badly is worse than leaving it in Latin script.
    i18n: {
      ta: { title: String, description: String, unit: String, storageAdvice: String },
      hi: { title: String, description: String, unit: String, storageAdvice: String },
      te: { title: String, description: String, unit: String, storageAdvice: String },
    },
    // Per-language share of words the glossary actually matched, 0..1. Shown
    // to the seller as an honest "N% auto-translated" rather than implying a
    // clean translation happened — same reasoning as the Fair Price
    // Negotiator saying "not enough comparable listings yet" out loud.
    translationCoverage: {
      ta: { type: Number, min: 0, max: 1 },
      hi: { type: Number, min: 0, max: 1 },
      te: { type: Number, min: 0, max: 1 },
    },
  },
  { timestamps: true }
)

// Recomputes every denormalized field from the variant array. Called by the
// controller before each save. The cheapest variant anchors price/mrp/unit so a
// listing reads as "from ₹50 / 1 kg" — the smallest amount a buyer could
// actually pay, which is what a storefront tile is expected to show.
export function syncVariantRollup(product) {
  const variants = product.variants || []
  if (!variants.length) return product

  const cheapest = variants.reduce((min, v) => (v.price < min.price ? v : min), variants[0])
  product.price = cheapest.price
  product.unit = cheapest.label
  product.quantity = variants.reduce((sum, v) => sum + (v.quantity || 0), 0)

  // `unit` is the cheapest variant's label, so its translations are the
  // cheapest variant's translations — rolled up here rather than re-derived,
  // for exactly the same reason the price is. Merged into the existing i18n
  // bag (which already holds the translated title/description written by the
  // controller) instead of replacing it.
  for (const lang of ["ta", "hi", "te"]) {
    const translatedLabel = cheapest.labelI18n?.[lang]
    if (!translatedLabel) continue
    if (!product.i18n) product.i18n = {}
    if (!product.i18n[lang]) product.i18n[lang] = {}
    product.i18n[lang].unit = translatedLabel
  }

  // Only carry an mrp up when the cheapest variant genuinely has one. Taking
  // the max mrp across all variants would let a discount on the 5 kg pack
  // advertise a saving against the 1 kg price the tile is actually displaying.
  if (cheapest.mrp && cheapest.mrp > cheapest.price) product.mrp = cheapest.mrp
  else product.mrp = undefined

  const location = [product.village, product.district, product.state].map((s) => (s || "").trim()).filter(Boolean)
  product.farmVillage = location.join(", ")

  return product
}

export const Product = mongoose.model("Product", productSchema)
