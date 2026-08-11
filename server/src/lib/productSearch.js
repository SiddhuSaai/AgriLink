import { Product } from "../models/Product.js"
import { embedQuery, embedTexts } from "./embeddings.js"
import { runWithFallback } from "./searchHealth.js"
import { normalizeQuery } from "./translate.js"

const VECTOR_INDEX = "product_vector_index"
const TEXT_INDEX = "product_text_index"

// Short text (title + description), so unlike document chunking this is
// cheap enough to compute synchronously in the request instead of a
// background job — no "created but not yet searchable" window to manage.
// Folding in the Crop Passport fields (irrigation/fertilizer/pesticide) gives
// real signal to queries like "organic" or "pesticide-free" without any new
// search-side code — same embedding, same $vectorSearch index, richer text.
export async function computeProductEmbedding({
  title,
  description,
  categoryName,
  farmVillage,
  irrigationMethod,
  fertilizerUsed,
  pesticideStatus,
  certification,
}) {
  // categoryName, not the category ObjectId — an id embeds as meaningless
  // noise, the human-readable name is what carries semantic signal.
  const text = [title, description, categoryName, farmVillage, irrigationMethod, fertilizerUsed, pesticideStatus, certification]
    .filter(Boolean)
    .join(". ")
  const [vector] = await embedTexts([text])
  return vector
}

// `embedding` is deliberately absent: it's 384 floats per product, which
// would dominate the payload of every marketplace list response for data no
// client ever reads.
const PROJECTION = {
  title: 1,
  description: 1,
  category: 1,
  categoryName: 1,
  // The full variant array: the storefront tile needs the cheapest price and
  // the product page needs every pack size, and a listings response is small
  // enough that a second round trip per card to fetch them would cost far more.
  variants: 1,
  price: 1,
  mrp: 1,
  unit: 1,
  quantity: 1,
  images: 1,
  owner: 1,
  status: 1,
  ratingAvg: 1,
  ratingCount: 1,
  farmVillage: 1,
  harvestDate: 1,
  certification: 1,
  createdAt: 1,
  // The whole translation bag rides along with every listing so the client can
  // switch language without refetching — a few hundred bytes per product
  // against a re-request of the entire grid. See
  // packages/shared/src/i18n/content.js for why the client picks rather than
  // the server filtering on Accept-Language.
  i18n: 1,
}

const PROJECTION_FIELDS = Object.keys(PROJECTION).join(" ")

// `rejected` is the only status that actually hides a listing (see
// Product.js) — vector search understands semantic similarity, not numeric
// constraints like "under ₹100", so category/price stay plain Mongo filters
// layered on top rather than something we ask the embedding to capture.
function buildFilter({ category, minPrice, maxPrice, inStockOnly }) {
  const filter = { status: { $ne: "rejected" } }
  if (category) filter.category = category
  if (inStockOnly) filter.quantity = { $gt: 0 }
  if (minPrice != null && !Number.isNaN(minPrice)) {
    filter.price = { ...(filter.price || {}), $gte: minPrice }
  }
  if (maxPrice != null && !Number.isNaN(maxPrice)) {
    filter.price = { ...(filter.price || {}), $lte: maxPrice }
  }
  return filter
}

async function vectorSearchProducts(queryVector, opts) {
  const { limit } = opts
  return Product.aggregate([
    {
      $vectorSearch: {
        index: VECTOR_INDEX,
        path: "embedding",
        queryVector,
        numCandidates: Math.max(100, limit * 20),
        limit,
        filter: buildFilter(opts),
      },
    },
    { $project: { ...PROJECTION, score: { $meta: "vectorSearchScore" } } },
  ])
}

// Every field the keyword half searches, English source and stored
// translations alike — mirrors the mapped paths in scripts/createIndexes.js.
// A Tamil query hits `i18n.ta.title` directly; an English one still hits
// `title`. Listing all three languages rather than only the caller's means a
// buyer browsing in Tamil who types an English brand name still finds it.
const TEXT_SEARCH_PATHS = [
  "title",
  "description",
  "categoryName",
  "farmVillage",
  "i18n.ta.title",
  "i18n.ta.description",
  "i18n.hi.title",
  "i18n.hi.description",
  "i18n.te.title",
  "i18n.te.description",
]

async function textSearchProducts(query, opts) {
  const { limit } = opts
  return Product.aggregate([
    {
      $search: {
        index: TEXT_INDEX,
        // fuzzy: a buyer typing "tomatos" or "capsicm" still matches. maxEdits 1
        // rather than 2 — 2 starts matching genuinely unrelated short words.
        text: { query, path: TEXT_SEARCH_PATHS, fuzzy: { maxEdits: 1 } },
      },
    },
    { $limit: limit * 5 },
    { $project: { ...PROJECTION, score: { $meta: "searchScore" } } },
    { $match: buildFilter(opts) },
    { $limit: limit },
  ])
}

// The fallback both Atlas Search paths degrade to (see lib/searchHealth.js for
// when and why). A real query against real data — case-insensitive substring
// matching across the same fields the text index covers — just without
// Lucene's ranking, stemming, or fuzziness. Escapes the query first: an
// unescaped "(" from user input is an invalid regex and would throw.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

// `alternatives` is the raw query plus any English terms it was rewritten to
// (see normalizeQuery). Each alternative is matched separately rather than as
// one string: a regex for the literal "தக்காளி tomato" matches nothing, where
// "தக்காளி" OR "tomato" matches both the Tamil translation and the English
// source. Lucene splits terms for itself, which is why only this fallback
// path needs the list.
async function regexSearchProducts(alternatives, opts) {
  const patterns = [...new Set(alternatives.map((a) => a.trim()).filter(Boolean))].map(
    (term) => new RegExp(escapeRegex(term), "i")
  )
  if (!patterns.length) return []

  return Product.find({
    ...buildFilter(opts),
    // Same field list as the Atlas Search path above, so the fallback that
    // runs while an index is still building doesn't quietly lose the ability
    // to match a Tamil or Telugu query.
    $or: patterns.flatMap((pattern) => TEXT_SEARCH_PATHS.map((path) => ({ [path]: pattern }))),
  })
    .select(PROJECTION_FIELDS)
    .sort({ ratingAvg: -1, createdAt: -1 })
    .limit(opts.limit)
    .lean()
}

function reciprocalRankFusion(lists, k = 60) {
  const fused = new Map()
  for (const list of lists) {
    list.forEach((item, rank) => {
      const key = String(item._id)
      const entry = fused.get(key) || { item, score: 0 }
      entry.score += 1 / (k + rank + 1)
      fused.set(key, entry)
    })
  }
  return [...fused.values()]
    .sort((a, b) => b.score - a.score)
    .map((e) => ({ ...e.item, fusedScore: e.score }))
}

// query may be empty — plain browse-with-filters, no search ranking needed.
// `sort` only applies to that browse path; once there's a query, relevance
// ordering is the whole point and an explicit sort would throw it away.
const BROWSE_SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { ratingAvg: -1, ratingCount: -1 },
}

export async function searchProducts(query, options = {}) {
  const { mode = "hybrid", sort = "newest", limit = 20 } = options
  const opts = {
    category: options.category,
    minPrice: options.minPrice,
    maxPrice: options.maxPrice,
    inStockOnly: options.inStockOnly,
    limit,
  }

  if (!query || !query.trim()) {
    return Product.find(buildFilter(opts))
      .select(PROJECTION_FIELDS)
      .sort(BROWSE_SORTS[sort] || BROWSE_SORTS.newest)
      .limit(limit)
      .lean()
  }

  const trimmed = query.trim()

  // A Tamil/Hindi/Telugu query is rewritten to carry its English equivalents
  // alongside the original ("தக்காளி" -> "தக்காளி tomato"). This matters most
  // for the VECTOR half: the local embedding model (Xenova/all-MiniLM-L6-v2)
  // is English-trained, so embedding a bare Tamil string produces a vector
  // with little useful signal, while the expanded string lands right next to
  // the English listings it should match. The keyword half benefits too, but
  // it has the mapped i18n.* paths as a second route in. See lib/translate.js.
  const { expanded, translatedTerms } = normalizeQuery(trimmed)
  const alternatives = [trimmed, ...translatedTerms]

  if (mode === "vector") {
    const queryVector = await embedQuery(expanded)
    return runWithFallback(
      VECTOR_INDEX,
      () => vectorSearchProducts(queryVector, opts),
      () => regexSearchProducts(alternatives, opts)
    )
  }

  if (mode === "text") {
    return runWithFallback(
      TEXT_INDEX,
      () => textSearchProducts(expanded, opts),
      () => regexSearchProducts(alternatives, opts)
    )
  }

  // Hybrid. Each half falls back independently — if only the vector index is
  // still building, the text half is still genuine Atlas Search, and RRF just
  // fuses one strong list with one weaker one instead of failing outright.
  const wide = { ...opts, limit: limit * 2 }
  const queryVector = await embedQuery(expanded)
  const [vectorResults, textResults] = await Promise.all([
    runWithFallback(
      VECTOR_INDEX,
      () => vectorSearchProducts(queryVector, wide),
      () => regexSearchProducts(alternatives, wide)
    ),
    runWithFallback(
      TEXT_INDEX,
      () => textSearchProducts(expanded, wide),
      () => regexSearchProducts(alternatives, wide)
    ),
  ])
  return reciprocalRankFusion([vectorResults, textResults]).slice(0, limit)
}
