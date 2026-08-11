import { useCallback, useState } from "react"
import { api } from "../lib/api.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

const MODES = ["vector", "text", "hybrid"]

// Search is a read-only query operation, not a CRUD resource — no
// create/update/delete here, just the one GET fired three ways in parallel so
// the UI can compare retrieval modes side by side.
//
// Cached per submitted query. This one is driven by a button press rather than
// by mounting, so the caching buys something slightly different from the rest
// of the app: re-running a query already on screen (which is exactly what
// happens when the same example gets typed twice while rehearsing a demo)
// costs nothing and returns instantly, instead of three more round trips
// through vector + text + hybrid retrieval.
export function useSearch() {
  const [query, setQuery] = useState("")
  // The query that has actually been *submitted*, kept separate from what's in
  // the input box. Keying the cache off `query` directly would fire a search
  // on every keystroke, which is the opposite of what this page is for.
  const [submitted, setSubmitted] = useState("")

  const { data, error, loading, refresh } = useQuery(
    qk.productSearch(submitted),
    () =>
      Promise.all(
        MODES.map((mode) => api.get(`/search?q=${encodeURIComponent(submitted)}&mode=${mode}&limit=5`))
      ).then(([vector, text, hybrid]) => ({
        vector: vector.results,
        text: text.results,
        hybrid: hybrid.results,
      })),
    { enabled: !!submitted, staleTime: STALE.search }
  )

  const search = useCallback((q) => {
    const trimmed = (q || "").trim()
    if (trimmed) setSubmitted(trimmed)
  }, [])

  return { query, setQuery, loading, results: data || null, error, search, refresh }
}
