import mongoose from "mongoose"
import { connectDB } from "../config/db.js"
import { Chunk } from "../models/Chunk.js"
import { Product } from "../models/Product.js"
import { env, EMBEDDING_DIMENSIONS } from "../config/env.js"

// ---------------------------------------------------------------------------
// Atlas Search / Vector Search index budget
//
// A free M0 cluster caps Atlas Search + Vector Search at THREE indexes for the
// whole cluster (not per collection, not per database). Exceeding it fails with
// `IllegalOperation: The maximum number of FTS indexes has been reached for
// this instance size` — which, if it happened silently at runtime, would take
// out marketplace search entirely.
//
// So the three slots are budgeted deliberately, highest demo/product value
// first, and the one thing that doesn't fit is served by a native MongoDB
// index instead of being faked or dropped:
//
//   1. products.product_vector_index  (vectorSearch) — semantic marketplace search
//   2. products.product_text_index    (search/FTS)   — keyword half of the hybrid
//   3. chunks.vector_index            (vectorSearch) — Farming Assistant retrieval
//   -. chunks.text                    (native $text) — keyword half of RAG retrieval
//
// The native `$text` index on `chunks.text` is real full-text search, just
// Lucene-in-Atlas-Search vs. MongoDB's built-in text index — free, unlimited,
// and it keeps the Assistant's hybrid retrieval genuinely hybrid. lib/rag.js
// picks whichever is actually available at query time.
// ---------------------------------------------------------------------------

const FTS_INDEX_BUDGET = 3

// Creates the index, or UPDATES its definition if it already exists. Updating
// matters because index definitions change with the schema (e.g. the text index
// moved from indexing `category` to `categoryName` when categories became a
// referenced collection) — skipping on "already exists" would silently leave a
// stale definition indexing a field that no longer holds a string, and keyword
// search would quietly stop matching on it. An update reuses the same slot, so
// this never costs anything against the M0 cap.
async function createIndexSafely(collection, definition) {
  try {
    await collection.createSearchIndex(definition)
    console.log(`  ✓ created "${definition.name}" on \`${collection.collectionName}\``)
    return "created"
  } catch (err) {
    if (err.codeName === "IndexAlreadyExists" || /already exists/i.test(err.message)) {
      await collection.updateSearchIndex(definition.name, definition.definition)
      console.log(`  ↻ updated existing "${definition.name}" on \`${collection.collectionName}\``)
      return "updated"
    }
    if (err.codeName === "IllegalOperation" && /maximum number of FTS indexes/i.test(err.message)) {
      console.log(`  ✗ "${definition.name}" SKIPPED — cluster is at its Atlas Search index cap (${FTS_INDEX_BUDGET} on M0).`)
      console.log(`    Free a slot in the Atlas UI (Search tab) and re-run, or accept the documented fallback.`)
      return "capped"
    }
    throw err
  }
}

// createSearchIndex fails outright if the collection doesn't exist yet, which
// it won't on a brand-new cluster before the first write — create it up front
// so this script works run-first, before any product/document exists.
async function ensureCollection(db, name) {
  const existing = await db.listCollections({ name }).toArray()
  if (!existing.length) {
    await db.createCollection(name)
    console.log(`  + created empty \`${name}\` collection`)
  }
  return db.collection(name)
}

async function countExistingSearchIndexes(db) {
  let total = 0
  for (const { name } of await db.listCollections().toArray()) {
    try {
      total += (await db.collection(name).listSearchIndexes().toArray()).length
    } catch {
      // Collection type that doesn't support search indexes (e.g. a view) —
      // not an error, just nothing to count.
    }
  }
  return total
}

async function main() {
  await connectDB()
  const db = mongoose.connection.db
  const dims = EMBEDDING_DIMENSIONS[env.embeddingProvider]

  const alreadyUsed = await countExistingSearchIndexes(db)
  console.log(`Atlas Search index budget: ${alreadyUsed}/${FTS_INDEX_BUDGET} slots in use on this database.`)
  console.log(`Embedding provider "${env.embeddingProvider}" -> ${dims} dimensions.\n`)

  const products = await ensureCollection(db, Product.collection.name)
  const chunks = await ensureCollection(db, Chunk.collection.name)

  console.log("Marketplace search on `products` (slots 1 & 2)...")

  await createIndexSafely(products, {
    name: "product_vector_index",
    type: "vectorSearch",
    definition: {
      fields: [
        { type: "vector", path: "embedding", numDimensions: dims, similarity: "cosine" },
        // Pre-filter fields: $vectorSearch can only filter on paths declared
        // here. Category/price/status filters run INSIDE the vector search
        // rather than as a post-$match, so `limit` returns N matching results
        // rather than N results that then get filtered down to fewer.
        { type: "filter", path: "category" },
        { type: "filter", path: "price" },
        { type: "filter", path: "status" },
      ],
    },
  })

  // Analyzer note: `lucene.standard` (the default) tokenises on Unicode word
  // boundaries, which is exactly right for Tamil, Devanagari and Telugu —
  // they're space-separated scripts, unlike CJK. So the translated fields
  // below need no per-language analyzer, just a mapping. Atlas does ship
  // language-specific analyzers, but none for these three, and picking
  // `lucene.english` for them would apply English stemming to Tamil text.
  await createIndexSafely(products, {
    name: "product_text_index",
    definition: {
      mappings: {
        dynamic: false,
        fields: {
          title: { type: "string" },
          description: { type: "string" },
          // categoryName, not category — `category` holds an ObjectId
          // reference now, and Atlas Search cannot follow it to the Category
          // document. The denormalized name is what's actually searchable.
          categoryName: { type: "string" },
          farmVillage: { type: "string" },
          // The stored machine translations (see server/src/lib/translate.js),
          // so a buyer searching "தக்காளி" gets a real keyword hit on the
          // Tamil title rather than relying solely on the query being
          // rewritten back into English. Both halves matter: the rewrite
          // handles words the glossary knows, this handles the rest.
          //
          // Costs no extra index slot — same index, more mapped paths, which
          // is the only reason it fits inside the M0 three-index cap.
          i18n: {
            type: "document",
            fields: {
              ta: { type: "document", fields: { title: { type: "string" }, description: { type: "string" } } },
              hi: { type: "document", fields: { title: { type: "string" }, description: { type: "string" } } },
              te: { type: "document", fields: { title: { type: "string" }, description: { type: "string" } } },
            },
          },
        },
      },
    },
  })

  console.log("\nFarming Assistant retrieval on `chunks` (slot 3)...")

  await createIndexSafely(chunks, {
    name: "vector_index",
    type: "vectorSearch",
    definition: {
      fields: [
        { type: "vector", path: "embedding", numDimensions: dims, similarity: "cosine" },
        { type: "filter", path: "owner" },
        { type: "filter", path: "document" },
      ],
    },
  })

  // Native MongoDB full-text index — the keyword half of the Assistant's
  // hybrid retrieval. Doesn't consume an Atlas Search slot (different
  // subsystem entirely), so this always exists regardless of cluster tier.
  console.log("\nNative MongoDB text index on `chunks.text` (no Atlas Search slot needed)...")
  try {
    await chunks.createIndex({ text: "text" }, { name: "chunk_text_fallback" })
    console.log(`  ✓ created "chunk_text_fallback" on \`chunks\``)
  } catch (err) {
    if (err.codeName === "IndexOptionsConflict" || err.code === 85 || err.code === 86) {
      console.log(`  = "chunk_text_fallback" already exists, skipping`)
    } else {
      throw err
    }
  }

  // Ordinary btree indexes — cheap, and the ones the hot query paths need.
  console.log("\nStandard indexes...")
  await Promise.all([
    products.createIndex({ owner: 1, createdAt: -1 }),
    products.createIndex({ status: 1, category: 1, price: 1 }),
    db.collection("categories").createIndex({ slug: 1 }, { unique: true }),
    db.collection("categories").createIndex({ sortOrder: 1, name: 1 }),
    db.collection("orders").createIndex({ buyer: 1, createdAt: -1 }),
    db.collection("orders").createIndex({ farmer: 1, createdAt: -1 }),
    db.collection("offers").createIndex({ farmer: 1, status: 1, createdAt: -1 }),
    db.collection("offers").createIndex({ buyer: 1, createdAt: -1 }),
    db.collection("events").createIndex({ owner: 1, createdAt: -1 }),
  ])
  console.log("  ✓ compound indexes on products / orders / offers / events")

  console.log("\nSubmitted. Atlas Search index builds take 1-2 minutes on Atlas's side.")
  console.log("Run `npm run check-indexes --workspace=server` to watch them go READY.")
  console.log("Search degrades gracefully while they build — it falls back to a")
  console.log("regex/native-text query rather than erroring (see lib/productSearch.js).")
  process.exit(0)
}

main().catch((err) => {
  console.error("Failed to create indexes:", err.message)
  process.exit(1)
})
