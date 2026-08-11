import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { ArrowLeft, Search as SearchIcon, X, Leaf, Loader2 } from "lucide-react"
import { useProducts } from "@shared/hooks/useProducts.js"
import { Img } from "@shared/components/ui/Img.jsx"
import { productImageUrl } from "@shared/lib/images.js"
import { useContentTranslation, useT } from "@shared/i18n/index.js"
import { formatCurrency } from "@shared/lib/format.js"

// Full-page search takeover, opened from the header's search icon — matches
// the tap-to-search pattern of real shopping apps (Flipkart/Amazon) rather
// than a permanently-docked bar.
//
// This used to run its own debounced fetch instead of the shared useProducts
// hook, so that an empty query fired no request at all. That still holds —
// `enabled` is now what expresses it — but going through the shared hook buys
// the cache: backspacing through a word re-shows each earlier prefix's results
// instantly from memory rather than re-querying hybrid search for a string the
// user just typed a second ago, and reopening the overlay with the same query
// costs nothing.
const DEBOUNCE_MS = 300

export function SearchOverlay({ onClose, initialQuery = "" }) {
  const navigate = useNavigate()
  const { t, lang } = useT()
  // Title/category/unit on a result row are farmer- and admin-authored
  // content, translated off the document's own i18n sub-document.
  const { tc } = useContentTranslation()
  const inputRef = useRef(null)
  const [query, setQuery] = useState(initialQuery)
  const [debounced, setDebounced] = useState(initialQuery.trim())

  // Mounted only while open (parent conditionally renders inside
  // AnimatePresence), so this is effectively "on open" already.
  useEffect(() => {
    requestAnimationFrame(() => inputRef.current?.focus())
    const onKeyDown = (e) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [query])

  const { products: results, loading, error } = useProducts({ q: debounced, limit: 8, enabled: !!debounced })
  // Tracked separately from "zero results". Rendering the definitive
  // "No products found for X" after a failed request states as fact that
  // nothing matched, when actually the request died and we have no idea.
  const failed = !!error
  // `loading` is false the moment a cached result for this query exists, so
  // re-typing a previous query shows its results with no spinner at all. The
  // extra clause covers the gap between the keystroke and the debounce firing,
  // which would otherwise render the previous query's results as if they were
  // the answer to the new one.
  const pending = loading || (!!query.trim() && query.trim() !== debounced)

  const goToResult = (id) => {
    onClose()
    navigate(`/products/${id}`)
  }

  const seeAllResults = () => {
    const q = query.trim()
    if (!q) return
    onClose()
    navigate(`/?q=${encodeURIComponent(q)}`)
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col bg-[var(--color-bg-primary)]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          seeAllResults()
        }}
        className="flex items-center gap-2 border-b border-[var(--color-border)] px-3 py-2.5 sm:px-4"
      >
        <button
          type="button"
          onClick={onClose}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-[var(--color-text-primary)] hover:bg-[var(--overlay-5)]"
          aria-label={t("store.search.close")}
        >
          <ArrowLeft size={20} />
        </button>
        <div className="relative flex-1">
          <SearchIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("store.search.placeholder")}
            className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] pl-10 pr-9 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none transition-colors focus:border-[var(--color-brand-500)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("")
                inputRef.current?.focus()
              }}
              className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
              aria-label={t("store.search.clear")}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </form>

      <div className="flex-1 overflow-y-auto">
        {!query.trim() ? (
          <p className="px-4 py-10 text-center text-sm text-[var(--color-text-muted)]">{t("store.search.hint")}</p>
        ) : pending ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--color-text-muted)]">
            <Loader2 size={16} className="animate-spin" /> {t("store.search.searching")}
          </div>
        ) : failed ? (
          <p className="px-4 py-10 text-center text-sm text-[var(--color-danger)]">{t("store.search.failed")}</p>
        ) : results.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-[var(--color-text-muted)]">
            {t("store.search.noResults", { query: query.trim() })}
          </p>
        ) : (
          <>
            {results.map((product) => {
              return (
                <button
                  key={product._id}
                  type="button"
                  onClick={() => goToResult(product._id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[var(--overlay-5)]"
                >
                  <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[var(--overlay-5)]">
                    <Img
                      src={productImageUrl(product)}
                      imgClassName="object-cover"
                      // Eight rows in a viewport-filling takeover — all of them
                      // are on screen, so lazy-loading would only delay them.
                      priority
                      fallback={<Leaf size={18} className="text-[var(--color-text-muted)]" />}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">{tc(product, "title")}</p>
                    {/* One key with placeholders, not three concatenated
                        fragments — the separator and the order of category vs
                        price are the translator's call, not this file's. */}
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {t("store.search.resultMeta", {
                        category: tc(product, "categoryName"),
                        price: formatCurrency(product.price, lang),
                        unit: tc(product, "unit"),
                      })}
                    </p>
                  </div>
                </button>
              )
            })}
            <button
              type="button"
              onClick={seeAllResults}
              className="w-full px-4 py-3.5 text-center text-sm font-medium text-[var(--color-brand-400)] hover:bg-[var(--overlay-5)]"
            >
              {t("store.search.seeAll", { query: query.trim() })}
            </button>
          </>
        )}
      </div>
    </motion.div>
  )
}
