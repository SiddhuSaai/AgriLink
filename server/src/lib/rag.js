import mongoose from "mongoose"
import { Chunk } from "../models/Chunk.js"
import { Document } from "../models/Document.js"
import { logEvent } from "../models/Event.js"
import { embedTexts, embedQuery } from "./embeddings.js"
import { chunkText } from "./chunker.js"
import { runWithFallback } from "./searchHealth.js"
import { normalizeQuery } from "./translate.js"

const CHUNK_VECTOR_INDEX = "vector_index"

// This runs fire-and-forget from the documents controller (the HTTP response
// already went out before this starts), so nothing here may ever reject —
// an unhandled rejection in a detached async call crashes the whole process,
// taking down every other user's request with it.
//
// It also must not assume `document` still exists: this can still be running
// when its owner deletes the document (or their whole account) mid-flight.
// `document.save()` throws DocumentNotFoundError in that case (Mongoose
// treats a zero-match update on a loaded document as an error); a plain
// `updateOne` by _id does not — a zero-match update is just a no-op, which is
// exactly the right behavior when there's nothing left to update.
export async function ingestDocument(document, rawText) {
  try {
    const pieces = chunkText(rawText)
    const vectors = await embedTexts(pieces)
    const chunkDocs = pieces.map((text, i) => ({
      owner: document.owner,
      document: document._id,
      seq: i,
      text,
      embedding: vectors[i],
    }))

    await Chunk.insertMany(chunkDocs)
    await Document.updateOne({ _id: document._id }, { status: "ready", chunkCount: chunkDocs.length })

    await logEvent("upload", document.owner, {
      documentId: document._id,
      title: document.title,
      chunkCount: chunkDocs.length,
      status: "ready",
    })
  } catch (err) {
    await Document.updateOne({ _id: document._id }, { status: "error", error: err.message }).catch(() => {})
    await logEvent("upload", document.owner, {
      documentId: document._id,
      title: document.title,
      status: "error",
    }).catch(() => {})
  }
}

async function retrieveVector(queryVector, { ownerId, limit = 5 } = {}) {
  const pipeline = [
    {
      $vectorSearch: {
        index: "vector_index",
        path: "embedding",
        queryVector,
        numCandidates: Math.max(100, limit * 20),
        limit,
        ...(ownerId ? { filter: { owner: new mongoose.Types.ObjectId(ownerId) } } : {}),
      },
    },
    {
      $project: {
        text: 1,
        document: 1,
        seq: 1,
        score: { $meta: "vectorSearchScore" },
      },
    },
  ]
  return Chunk.aggregate(pipeline)
}

// The keyword half of hybrid retrieval, served by MongoDB's NATIVE text index
// (`chunk_text_fallback`, created in scripts/createIndexes.js) rather than an
// Atlas Search index.
//
// This is a deliberate budget decision, not a downgrade by accident: a free M0
// cluster allows only three Atlas Search/Vector Search indexes cluster-wide,
// and all three are spent where they buy the most — semantic + keyword search
// on `products` (the marketplace, which buyers actually use) and semantic
// search on `chunks`. A native `$text` index costs nothing against that cap
// and still gives real stemmed, scored full-text matching, so the Assistant's
// retrieval stays genuinely hybrid instead of one of the halves being dropped.
async function retrieveText(query, { ownerId, limit = 5 } = {}) {
  const filter = {
    $text: { $search: query },
    ...(ownerId ? { owner: new mongoose.Types.ObjectId(ownerId) } : {}),
  }
  try {
    return await Chunk.find(filter, { text: 1, document: 1, seq: 1, owner: 1, score: { $meta: "textScore" } })
      .sort({ score: { $meta: "textScore" } })
      .limit(limit)
      .lean()
  } catch (err) {
    // Only reachable before createIndexes.js has run — a $text query with no
    // text index throws. Degrade to substring matching rather than taking the
    // whole Assistant down over a setup step.
    if (err.code === 27 || /text index required/i.test(err.message || "")) {
      console.warn("[rag] no text index on chunks yet, using substring fallback:", err.message)
      const pattern = new RegExp(query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
      return Chunk.find({ text: pattern, ...(ownerId ? { owner: new mongoose.Types.ObjectId(ownerId) } : {}) })
        .select("text document seq owner")
        .limit(limit)
        .lean()
    }
    throw err
  }
}

// Reciprocal rank fusion: merges two ranked lists by position rather than
// raw score, which sidesteps vector cosine scores and Lucene text scores
// living on completely different scales. Standard technique for hybrid search.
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

// Atlas Vector Search throws (not "returns nothing") while its index is still
// building, which would take the Assistant down for the 1-2 minutes after
// setup. runWithFallback degrades that half to the native text index instead —
// see lib/searchHealth.js.
export async function retrieve(query, { mode = "hybrid", ownerId, limit = 5 } = {}) {
  if (!query || !query.trim()) return []

  // A farmer running the app in Tamil asks the Assistant in Tamil, but the
  // knowledge base is English prose the admin curated — it is not translated
  // content — so a bare Tamil question would retrieve literally nothing.
  // Expanding it with its English equivalents ("தக்காளி" -> "தக்காளி tomato")
  // fixes both halves at once: the local embedding model is English-trained,
  // and the $text half gets real keyword terms to match on. Exactly the
  // rewrite productSearch.js already applies to marketplace queries, and an
  // English question comes back untouched, so the English path is unchanged.
  const { expanded } = normalizeQuery(query)

  if (mode === "text") {
    return retrieveText(expanded, { ownerId, limit })
  }

  if (mode === "vector") {
    const queryVector = await embedQuery(expanded)
    return runWithFallback(
      CHUNK_VECTOR_INDEX,
      () => retrieveVector(queryVector, { ownerId, limit }),
      () => retrieveText(expanded, { ownerId, limit })
    )
  }

  const queryVector = await embedQuery(expanded)
  const [vectorResults, textResults] = await Promise.all([
    runWithFallback(
      CHUNK_VECTOR_INDEX,
      () => retrieveVector(queryVector, { ownerId, limit: limit * 2 }),
      () => retrieveText(expanded, { ownerId, limit: limit * 2 })
    ),
    retrieveText(expanded, { ownerId, limit: limit * 2 }),
  ])
  return reciprocalRankFusion([vectorResults, textResults]).slice(0, limit)
}
