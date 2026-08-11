import mongoose from "mongoose"
import { connectDB } from "../config/db.js"
import { Product, syncVariantRollup } from "../models/Product.js"
import { Category, slugify } from "../models/Category.js"

// Forward-migrates documents written before two schema changes:
//
//   1. Categories became a real admin-managed collection. `Product.category`
//      used to be an enum string ("Vegetables"); it's now an ObjectId
//      reference plus a denormalized `categoryName`.
//   2. Pack sizes became first-class. Price and stock used to live on the
//      product; they now live on `Product.variants[]`, with the product
//      keeping a denormalized rollup.
//
// Categories are derived from what's ACTUALLY in the database — the distinct
// category strings on existing products — not from a hardcoded list. A fresh
// install therefore ends up with exactly the categories its data needs, and
// the admin adds the rest through the Categories page (or uses the one-click
// starter set there). That keeps the "no seeded data" rule intact.
//
// Idempotent: re-running skips anything already migrated.
//
//   npm run migrate --workspace=server

async function migrateCategories() {
  const db = mongoose.connection.db
  const products = db.collection("products")

  // Raw driver, not the model: these documents still hold a STRING in
  // `category`, which no longer matches the Mongoose schema's ObjectId type
  // and would fail to cast on read.
  const legacy = await products.distinct("category", { category: { $type: "string" } })

  if (!legacy.length) {
    console.log("Categories: no legacy string categories found, nothing to do.")
    return 0
  }
  console.log(`Categories: found ${legacy.length} distinct legacy value(s): ${legacy.join(", ")}`)

  let migrated = 0
  for (const name of legacy) {
    const slug = slugify(name)
    let category = await Category.findOne({ slug })
    if (!category) {
      category = await Category.create({ name, slug, icon: "Leaf", sortOrder: 0 })
      console.log(`  + created category "${name}"`)
    }

    const { modifiedCount } = await products.updateMany(
      { category: name },
      { $set: { category: category._id, categoryName: category.name } }
    )
    migrated += modifiedCount
    console.log(`  ↻ repointed ${modifiedCount} product(s) to "${name}"`)
  }
  return migrated
}

// Backfills `categoryName` for products that already reference a Category by
// id but predate the denormalized field.
async function backfillCategoryNames() {
  const missing = await Product.find({ categoryName: { $in: [null, ""] } }).select("category").lean()
  if (!missing.length) return 0

  const categories = await Category.find({ _id: { $in: missing.map((p) => p.category) } })
    .select("name")
    .lean()
  const nameById = new Map(categories.map((c) => [String(c._id), c.name]))

  let n = 0
  for (const p of missing) {
    const name = nameById.get(String(p.category))
    if (!name) continue
    await Product.updateOne({ _id: p._id }, { $set: { categoryName: name } })
    n++
  }
  return n
}

async function migrateVariants() {
  const db = mongoose.connection.db
  const products = db.collection("products")

  const legacy = await products
    .find({ $or: [{ variants: { $exists: false } }, { variants: { $size: 0 } }] })
    .toArray()

  if (!legacy.length) {
    console.log("Variants: every product already has pack sizes, nothing to do.")
    return 0
  }

  console.log(`Variants: backfilling ${legacy.length} product(s) from their flat price/unit/quantity...`)
  for (const doc of legacy) {
    // The pre-variant product becomes exactly one pack size, preserving the
    // price, MRP, unit label and stock it already had — nothing is invented and
    // nothing a buyer previously saw changes.
    const variant = {
      _id: new mongoose.Types.ObjectId(),
      label: doc.unit || "1 unit",
      price: doc.price ?? 0,
      quantity: doc.quantity ?? 0,
    }
    if (doc.mrp && doc.mrp > variant.price) variant.mrp = doc.mrp

    await products.updateOne({ _id: doc._id }, { $set: { variants: [variant] } })
    console.log(`  + "${doc.title}" -> 1 pack size (${variant.label} @ ₹${variant.price}, ${variant.quantity} in stock)`)
  }
  return legacy.length
}

// Splits the old single free-text `farmVillage` into village/district/state.
// Best-effort by design: "Nashik, Maharashtra" splits cleanly, anything else
// lands in `village` so no information is ever lost, and the farmer can
// correct it on their next edit.
async function migratePassportLocation() {
  const legacy = await Product.find({
    farmVillage: { $nin: [null, ""] },
    $or: [{ village: { $in: [null, ""] } }, { village: { $exists: false } }],
  })
    .select("farmVillage")
    .lean()

  if (!legacy.length) {
    console.log("Crop Passport: no legacy location strings to split.")
    return 0
  }

  for (const p of legacy) {
    const parts = String(p.farmVillage).split(",").map((s) => s.trim()).filter(Boolean)
    const [village = p.farmVillage, district = "", state = ""] = parts.length >= 3 ? parts : [parts[0], "", parts[1] || ""]
    await Product.updateOne({ _id: p._id }, { $set: { village, district, state } })
    console.log(`  ↻ "${p.farmVillage}" -> village="${village}" district="${district}" state="${state}"`)
  }
  return legacy.length
}

// Recomputes price/mrp/unit/quantity/farmVillage from the (now guaranteed)
// variant array and location fields, so every document is internally
// consistent regardless of which of the steps above touched it.
async function resyncRollups() {
  const all = await Product.find({}).select("+variants")
  let n = 0
  for (const product of all) {
    if (!product.variants?.length) continue
    syncVariantRollup(product)
    await product.save()
    n++
  }
  return n
}

async function main() {
  await connectDB()
  console.log(`Migrating \`${mongoose.connection.name}\`\n`)

  await migrateCategories()
  const named = await backfillCategoryNames()
  if (named) console.log(`Categories: backfilled ${named} categoryName value(s).`)

  console.log("")
  await migrateVariants()

  console.log("")
  await migratePassportLocation()

  console.log("")
  const resynced = await resyncRollups()
  console.log(`Rollups: recomputed price/stock/location on ${resynced} product(s).`)

  const categories = await Category.countDocuments()
  const products = await Product.countDocuments()
  console.log(`\nDone. ${products} product(s) across ${categories} categor${categories === 1 ? "y" : "ies"}.`)
  if (!categories) {
    console.log("No categories exist yet — add them in the admin app (Categories → Add starter set).")
  }

  await mongoose.disconnect()
  process.exit(0)
}

main().catch(async (err) => {
  console.error("Migration failed:", err)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
