import mongoose from "mongoose"
import { connectDB } from "../config/db.js"
import { Product, syncVariantRollup } from "../models/Product.js"
import { Category } from "../models/Category.js"
import { Order } from "../models/Order.js"
import { translateFields, translationCoverage } from "../lib/translate.js"
import { TRANSLATION_TARGETS } from "../i18n/index.js"

// ---------------------------------------------------------------------------
// npm run translate-content
//
// Re-derives the stored Tamil/Hindi/Telugu translations for every product,
// category and order line already in the database.
//
// Two reasons this exists rather than translations only ever being written on
// save (which they also are, in the controllers):
//
//   1. Content created before this feature shipped has no `i18n` at all and
//      would render English forever to a Tamil buyer. This is the migration.
//   2. The glossaries in server/src/i18n/glossary/ will keep growing. Adding
//      "drumstick" tomorrow should improve every listing that already
//      mentions it, not only listings created after the edit.
//
// This is NOT seed data (CLAUDE.md rule 10) — it creates nothing and invents
// nothing. It only recomputes a derived field from content real users already
// entered, and on an empty platform it does nothing at all and says so.
//
// Order line items are deliberately NOT re-translated by default: they're
// snapshots of what the buyer was shown at purchase time, and rewriting them
// would change the record of a past transaction. `--orders` opts into
// backfilling only those that have no translation at all (i.e. orders placed
// before this feature existed), which is a genuine gap rather than a rewrite.
// ---------------------------------------------------------------------------

const args = new Set(process.argv.slice(2))
const DRY_RUN = args.has("--dry-run")
const INCLUDE_ORDERS = args.has("--orders")
const FORCE = args.has("--force")

function pct(value) {
  return `${Math.round((value || 0) * 100)}%`
}

async function translateCategories() {
  const categories = await Category.find({})
  if (!categories.length) {
    console.log("  (no categories yet — nothing to translate)")
    return 0
  }

  let written = 0
  for (const category of categories) {
    // An admin-authored override always wins over the machine translation —
    // that's the entire reason the admin Categories form has translation
    // fields. Without this guard, running the script would silently discard
    // every hand-correction the admin has made.
    const hasManualOverride = TRANSLATION_TARGETS.some((lang) => category.i18n?.[lang]?.name)
    if (hasManualOverride && !FORCE) {
      console.log(`  = "${category.name}" has manual translations, skipping (use --force to overwrite)`)
      continue
    }

    const i18n = translateFields({ name: category.name, description: category.description })
    if (!DRY_RUN) {
      category.i18n = i18n
      await category.save()
    }
    written += 1
    console.log(`  ✓ ${category.name} -> ${TRANSLATION_TARGETS.map((l) => `${l}: ${i18n[l]?.name || "—"}`).join("  ")}`)
  }
  return written
}

async function translateProducts() {
  // A cursor rather than .find().lean() — a real marketplace's product
  // collection is the one thing here that could outgrow memory, and this
  // script is the only place that touches every document at once.
  const total = await Product.countDocuments()
  if (!total) {
    console.log("  (no products yet — nothing to translate)")
    return 0
  }

  // Categories are needed to fill each product's denormalized
  // categoryNameI18n, and there are only a couple of dozen — one query, not
  // one per product.
  const categories = await Category.find({}).select("name i18n").lean()
  const categoryById = new Map(categories.map((c) => [String(c._id), c]))

  let written = 0
  const cursor = Product.find({}).cursor()

  for await (const product of cursor) {
    const i18n = translateFields({
      title: product.title,
      description: product.description,
      storageAdvice: product.storageAdvice,
    })
    const coverage = translationCoverage({ title: product.title, description: product.description })

    // Variant pack labels ("1 kg", "Crate of 12") carry their own
    // translations — see the model. syncVariantRollup then copies the
    // cheapest one up into i18n.<lang>.unit, so do this BEFORE the rollup.
    for (const variant of product.variants || []) {
      const labelI18n = translateFields({ label: variant.label })
      variant.labelI18n = Object.fromEntries(
        TRANSLATION_TARGETS.map((lang) => [lang, labelI18n[lang]?.label]).filter(([, value]) => value)
      )
    }

    const category = categoryById.get(String(product.category))
    const categoryNameI18n = category?.i18n
      ? Object.fromEntries(TRANSLATION_TARGETS.map((lang) => [lang, category.i18n[lang]?.name]).filter(([, v]) => v))
      : translateFields({ name: product.categoryName })

    if (!DRY_RUN) {
      product.i18n = i18n
      product.translationCoverage = coverage
      product.categoryNameI18n = category?.i18n
        ? categoryNameI18n
        : Object.fromEntries(TRANSLATION_TARGETS.map((lang) => [lang, categoryNameI18n[lang]?.name]).filter(([, v]) => v))
      syncVariantRollup(product)
      await product.save()
    }

    written += 1
    console.log(
      `  ✓ ${product.title}` +
        `\n      ta: ${i18n.ta?.title || "—"}  (${pct(coverage.ta)})` +
        `\n      hi: ${i18n.hi?.title || "—"}  (${pct(coverage.hi)})` +
        `\n      te: ${i18n.te?.title || "—"}  (${pct(coverage.te)})`
    )
  }
  return written
}

// Only fills genuine holes — see the header. An order whose items already
// carry titleI18n is left exactly as the buyer saw it.
async function backfillOrders() {
  const orders = await Order.find({ "items.titleI18n": { $exists: false } })
  if (!orders.length) {
    console.log("  (every order already carries its translation snapshot)")
    return 0
  }

  let written = 0
  for (const order of orders) {
    for (const item of order.items) {
      if (item.titleI18n?.ta) continue
      const titleI18n = translateFields({ title: item.title })
      const labelI18n = item.variantLabel ? translateFields({ label: item.variantLabel }) : {}
      item.titleI18n = Object.fromEntries(
        TRANSLATION_TARGETS.map((lang) => [lang, titleI18n[lang]?.title]).filter(([, v]) => v)
      )
      item.variantLabelI18n = Object.fromEntries(
        TRANSLATION_TARGETS.map((lang) => [lang, labelI18n[lang]?.label]).filter(([, v]) => v)
      )
    }
    if (!DRY_RUN) await order.save()
    written += 1
  }
  console.log(`  ✓ backfilled ${written} pre-existing order(s)`)
  return written
}

async function main() {
  await connectDB()
  console.log(`Translating stored content into: ${TRANSLATION_TARGETS.join(", ")}${DRY_RUN ? "   [DRY RUN]" : ""}\n`)

  console.log("Categories...")
  const categoryCount = await translateCategories()

  console.log("\nProducts...")
  const productCount = await translateProducts()

  let orderCount = 0
  if (INCLUDE_ORDERS) {
    console.log("\nOrders (snapshot backfill)...")
    orderCount = await backfillOrders()
  }

  console.log(
    `\n${DRY_RUN ? "Would update" : "Updated"} ${categoryCount} categor${categoryCount === 1 ? "y" : "ies"}, ` +
      `${productCount} product${productCount === 1 ? "" : "s"}` +
      (INCLUDE_ORDERS ? `, ${orderCount} order${orderCount === 1 ? "" : "s"}` : "") +
      "."
  )
  if (!INCLUDE_ORDERS) console.log("Pass --orders to also backfill pre-existing order line snapshots.")

  await mongoose.disconnect()
  process.exit(0)
}

main().catch((err) => {
  console.error("Translation backfill failed:", err.message)
  process.exit(1)
})
