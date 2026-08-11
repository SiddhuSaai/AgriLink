import mongoose from "mongoose"

// Admin-managed taxonomy. Categories used to be a hardcoded array in both the
// server model and the client constants file, which meant adding one was a code
// change and a redeploy. They're now a real collection: the admin app owns CRUD,
// every seller's product form reads the dropdown from here, and the buyer
// storefront builds its category rail from the same source.
//
// `Product.category` is an ObjectId reference to one of these, with
// `Product.categoryName` denormalized alongside it — see Product.js for why
// (Atlas Search indexes a string, not a join).
const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // URL-safe stable key. The buyer storefront filters by slug rather than by
    // ObjectId so category links stay human-readable and shareable
    // (/?category=leafy-greens, not /?category=6a7b...). Unique with a
    // case-insensitive collation so "Leafy Greens" and "leafy greens" can't
    // both exist.
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, default: "" },
    // GridFS id for an uploaded tile image. Optional — the UI falls back to a
    // lucide icon chosen by `icon` when absent, so a category is usable the
    // moment it's created without forcing an upload first.
    image: { type: mongoose.Schema.Types.ObjectId, default: null },
    // Name of a lucide icon, used when there's no uploaded image. Kept as a
    // plain string the client maps to a component — the server has no business
    // importing an icon library.
    icon: { type: String, trim: true, default: "Leaf" },
    // Manual ordering for the storefront rail; ties break by name.
    sortOrder: { type: Number, default: 0 },
    // Soft disable. Deleting a category that products already reference would
    // orphan them, so the admin route refuses that and offers this instead:
    // hidden from the storefront and from the seller dropdown, but existing
    // listings keep working and keep their label.
    active: { type: Boolean, default: true, index: true },

    // Category names are the most-read dynamic text in the whole storefront —
    // the home rail, the drawer grid, every seller's dropdown and the
    // filter chips all render them. Auto-translated on write like product
    // prose, but unlike products these are ADMIN-EDITABLE (see
    // categories.controller.js): there are only a couple of dozen of them,
    // they're permanent, and a taxonomy is exactly the place where a
    // hand-corrected translation is worth the two minutes it costs.
    //
    // `slug` is deliberately NOT translated — it's the URL key
    // (/?category=leafy-greens) and the join key the storefront filters by,
    // so it must stay stable and identical in every language.
    i18n: {
      ta: { name: String, description: String },
      hi: { name: String, description: String },
      te: { name: String, description: String },
    },
  },
  { timestamps: true }
)

categorySchema.index({ sortOrder: 1, name: 1 })

export function slugify(name) {
  return String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
}

export const Category = mongoose.model("Category", categorySchema)
