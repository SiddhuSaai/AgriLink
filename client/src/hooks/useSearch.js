import { useState } from "react"
import { api } from "../lib/api.js"

const MODES = ["vector", "text", "hybrid"]

// Search is a read-only query operation, not a CRUD resource — no
// create/update/delete here, just the one GET fired three ways in parallel
// so the UI can compare retrieval modes side by side.
export function useSearch() {
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState(null)
  const [error, setError] = useState("")

  const search = async (q) => {
    if (!q.trim()) return
    setLoading(true)
    setError("")
    try {
      const [vector, text, hybrid] = await Promise.all(
        MODES.map((mode) => api.get(`/search?q=${encodeURIComponent(q)}&mode=${mode}&limit=5`))
      )
      setResults({ vector: vector.results, text: text.results, hybrid: hybrid.results })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return { query, setQuery, loading, results, error, search }
}
