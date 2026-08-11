import mongoose from "mongoose"

// ---------------------------------------------------------------------------
// Atlas Search availability, and why every search path has a fallback.
//
// `$vectorSearch` / `$search` are not "return no results" when their index is
// missing or still building — they throw, which turns a marketplace browse
// into a 500. Index builds take 1-2 minutes after createIndexes.js runs, and
// on a free M0 cluster an index can also be evicted or capped. Any of those
// during a live demo would take out the entire product listing page.
//
// So callers wrap their Atlas Search attempt in `runWithFallback`: if the
// stage throws for an index-availability reason, we serve a real (if less
// clever) MongoDB query instead and mark the index unavailable for a short
// window so the next N requests skip straight to the fallback rather than
// paying for the failing aggregation every time. The window is short because
// a building index becomes usable on its own — this must heal without a
// restart.
// ---------------------------------------------------------------------------

const UNAVAILABLE_TTL_MS = 20_000

const unavailableUntil = new Map()

// Atlas surfaces a missing/building search index a few different ways
// depending on the stage and driver version — match on the shape of the
// message rather than a single code, and treat only these as "fall back".
// Anything else is a real bug and must keep propagating.
function isIndexUnavailableError(err) {
  const message = String(err?.message || "")
  const code = err?.code
  return (
    err?.codeName === "IndexNotFound" ||
    code === 27 ||
    code === 31082 ||
    /index not found/i.test(message) ||
    /no such index/i.test(message) ||
    /is not queryable/i.test(message) ||
    /Unrecognized pipeline stage name: '\$(vectorSearch|search)'/i.test(message) ||
    /PlanExecutor error.*\$(vectorSearch|search)/i.test(message) ||
    /\$(vectorSearch|search) is not allowed/i.test(message) ||
    /search index.*(building|not ready|does not exist)/i.test(message)
  )
}

export function isAvailable(indexName) {
  const until = unavailableUntil.get(indexName)
  if (until === undefined) return true
  if (Date.now() >= until) {
    unavailableUntil.delete(indexName)
    return true
  }
  return false
}

function markUnavailable(indexName, err) {
  if (!unavailableUntil.has(indexName)) {
    console.warn(`[search] "${indexName}" unavailable, using fallback for ${UNAVAILABLE_TTL_MS / 1000}s:`, err.message)
  }
  unavailableUntil.set(indexName, Date.now() + UNAVAILABLE_TTL_MS)
}

// Runs `attempt` (an Atlas Search aggregation). On an index-availability
// failure — or if this index is already known-unavailable — runs `fallback`
// instead. Any other error propagates, so real bugs still surface loudly.
export async function runWithFallback(indexName, attempt, fallback) {
  if (!isAvailable(indexName)) return fallback()

  try {
    return await attempt()
  } catch (err) {
    if (!isIndexUnavailableError(err)) throw err
    markUnavailable(indexName, err)
    return fallback()
  }
}

// Live status for the health endpoint / setup script — reports what Atlas
// actually says, not our cached guess.
export async function describeSearchIndexes() {
  const db = mongoose.connection.db
  if (!db) return []

  const out = []
  for (const collectionName of ["products", "chunks"]) {
    try {
      const indexes = await db.collection(collectionName).listSearchIndexes().toArray()
      for (const index of indexes) {
        out.push({
          collection: collectionName,
          name: index.name,
          type: index.type || "search",
          status: index.status,
          queryable: !!index.queryable,
        })
      }
    } catch {
      // Collection doesn't exist yet — nothing to report, not an error.
    }
  }
  return out
}
