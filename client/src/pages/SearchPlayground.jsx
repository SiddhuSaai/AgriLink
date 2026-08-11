import { Search as SearchIcon } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { Input, Button, EmptyState } from "../components/ui/Primitives.jsx"
import { SpotlightCard } from "../components/ui/SpotlightCard.jsx"
import { useSearch } from "../hooks/useSearch.js"

const MODES = [
  { key: "vector", label: "Vector", description: "Semantic similarity only" },
  { key: "text", label: "Text", description: "Exact keyword match only" },
  { key: "hybrid", label: "Hybrid", description: "Both, fused by rank" },
]

// The technical-flex counterpart to the Marketplace's search bar — same
// underlying hybrid search, but run three ways side by side so the
// difference between vector/text/hybrid is actually visible. See CLAUDE.md
// "AI features".
export function SearchPlayground() {
  const { query, setQuery, loading, results, error, search } = useSearch()

  const handleSubmit = (e) => {
    e.preventDefault()
    search(query)
  }

  return (
    <AppShell title="Search Playground">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder='Try "organic tomatoes" or "fresh mangoes"...' className="flex-1" />
        <Button type="submit" loading={loading}>
          Search
        </Button>
      </form>

      {error && <p className="mt-3 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

      {!results && !loading && (
        <div className="mt-8">
          <EmptyState
            icon={SearchIcon}
            title="Compare retrieval modes side by side"
            description="Run one product search through Atlas Vector Search, Atlas full-text Search, and hybrid rank fusion at once — see exactly why hybrid wins."
          />
        </div>
      )}

      {results && (
        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {MODES.map((m) => (
            <div key={m.key} className="animate-result-in">
              <div className="mb-2 flex items-center justify-between px-1">
                <div>
                  <h3 className="font-semibold text-[var(--color-text-primary)]">{m.label}</h3>
                  <p className="text-xs text-[var(--color-text-muted)]">{m.description}</p>
                </div>
                <span className="rounded-full bg-[var(--overlay-8)] px-2 py-1 text-xs text-[var(--color-text-muted)]">{results[m.key].length}</span>
              </div>

              <div className="space-y-2">
                {results[m.key].length === 0 && <div className="card p-4 text-center text-xs text-[var(--color-text-muted)]">No matches</div>}
                {results[m.key].map((r) => (
                  <SpotlightCard key={r.productId} className="p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-medium text-[var(--color-brand-400)]">{r.title}</p>
                      <span className="shrink-0 text-[10px] text-[var(--color-text-muted)]">{r.score?.toFixed(3)}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                      {r.category} · ₹{r.price}/{r.unit}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--color-text-secondary)]">{r.text}</p>
                  </SpotlightCard>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  )
}
