import { Search as SearchIcon } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { Input, Button, EmptyState } from "../components/ui/Primitives.jsx"
import { SpotlightCard } from "../components/ui/SpotlightCard.jsx"
import { useSearch } from "../hooks/useSearch.js"
import { useT, useEnumLabel, useContentTranslation } from "@shared/i18n/index.js"
import { formatCurrency } from "@shared/lib/format.js"

// `key` is the literal value sent to the server as ?mode=, so it stays English.
// The visible heading comes from the shared enum.searchMode vocabulary; only
// the one-line blurb under it is page-specific copy, hence descriptionKey.
const MODES = [
  { key: "vector", descriptionKey: "searchPlayground.modeVectorDescription" },
  { key: "text", descriptionKey: "searchPlayground.modeTextDescription" },
  { key: "hybrid", descriptionKey: "searchPlayground.modeHybridDescription" },
]

// The technical-flex counterpart to the Marketplace's search bar — same
// underlying hybrid search, but run three ways side by side so the
// difference between vector/text/hybrid is actually visible. See CLAUDE.md
// "AI features".
export function SearchPlayground() {
  const { query, setQuery, loading, results, error, search } = useSearch()
  const { t, lang } = useT()
  const enumLabel = useEnumLabel()
  const { tc } = useContentTranslation()

  const handleSubmit = (e) => {
    e.preventDefault()
    search(query)
  }

  return (
    <AppShell title={t("searchPlayground.title")}>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlayground.placeholder")} className="flex-1" />
        <Button type="submit" loading={loading}>
          {t("common.search")}
        </Button>
      </form>

      {error && <p className="mt-3 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

      {!results && !loading && (
        <div className="mt-8">
          <EmptyState
            icon={SearchIcon}
            title={t("searchPlayground.emptyTitle")}
            description={t("searchPlayground.emptyDescription")}
          />
        </div>
      )}

      {results && (
        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {MODES.map((m) => (
            <div key={m.key} className="animate-result-in">
              <div className="mb-2 flex items-center justify-between px-1">
                <div>
                  <h3 className="font-semibold text-[var(--color-text-primary)]">{enumLabel("searchMode", m.key)}</h3>
                  <p className="text-xs text-[var(--color-text-muted)]">{t(m.descriptionKey)}</p>
                </div>
                <span className="rounded-full bg-[var(--overlay-8)] px-2 py-1 text-xs text-[var(--color-text-muted)]">{results[m.key].length}</span>
              </div>

              <div className="space-y-2">
                {results[m.key].length === 0 && <div className="card p-4 text-center text-xs text-[var(--color-text-muted)]">{t("common.noResults")}</div>}
                {results[m.key].map((r) => (
                  <SpotlightCard key={r.productId} className="p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      {/* /api/search flattens every hit into a small debug-shaped payload that
                          drops the product's `i18n` bag (and renames `description` to `text`),
                          so listing copy here still renders in the seller's source language.
                          tc() is used anyway wherever the field name still lines up, so this
                          page starts translating for free the moment that projection carries
                          i18n — see search.controller.js. */}
                      <p className="truncate text-xs font-medium text-[var(--color-brand-400)]">{tc(r, "title")}</p>
                      <span className="shrink-0 text-[10px] text-[var(--color-text-muted)]">{r.score?.toFixed(3)}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                      {t("searchPlayground.resultMeta", {
                        category: r.category,
                        price: formatCurrency(r.price, lang),
                        unit: tc(r, "unit"),
                      })}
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
