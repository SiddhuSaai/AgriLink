import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { motion } from "framer-motion"
import { Search as SearchIcon, SlidersHorizontal, X } from "lucide-react"
import { useProducts } from "@shared/hooks/useProducts.js"
import { Input, Button, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { ProductCard } from "@shared/components/marketplace/ProductCard.jsx"
import { useCategories } from "@shared/hooks/useCategories.js"
import { useT, useContentTranslation } from "@shared/i18n/index.js"
import { stagger, fadeUp } from "@shared/lib/animations.js"
import { StoreShell } from "../components/StoreShell.jsx"
import { HeroCarousel } from "../components/HeroCarousel.jsx"
import { CategoryRail } from "../components/CategoryRail.jsx"
import { ProductRail } from "../components/ProductRail.jsx"
import { useRecentlyViewed } from "../hooks/useRecentlyViewed.js"

const HOME_BATCH_LIMIT = 60 // fetched once, grouped client-side into per-category rows
// Matches ProductRail's MAX_PREVIEW — the most a category row ever shows is
// 2 rows × 4 cols (desktop), so fetching/keeping more than 8 per category
// here would just be discarded by the rail anyway.
const SECTION_SIZE = 8
// Long enough to cover typing a four-digit price, short enough not to feel
// like lag on a single-digit one.
const PRICE_DEBOUNCE_MS = 400

// "Results for “tomato”" / "Browsing Leafy Greens" — one sentence with one
// emphasised term in the middle of it. Deliberately ONE translation key with a
// {placeholder} rather than a prefix string glued to the term: Tamil and Hindi
// put the term in a different position in the sentence, so two concatenated
// t() calls come out as word salad. The emphasis span is positioned by
// splitting the translated template on its own placeholder, which keeps the
// styling without splitting the copy.
function SentenceWithTerm({ template, token, children }) {
  const [before, after] = template.split(token)
  return (
    <span>
      {before}
      <span className="font-medium text-[var(--color-text-primary)]">{children}</span>
      {after}
    </span>
  )
}

export function Marketplace() {
  const [searchParams, setSearchParams] = useSearchParams()
  const q = searchParams.get("q") || ""
  const category = searchParams.get("category") || ""
  const [minPrice, setMinPrice] = useState("")
  const [maxPrice, setMaxPrice] = useState("")
  const [filtersOpen, setFiltersOpen] = useState(false)
  const { recentlyViewed } = useRecentlyViewed()
  const { categories } = useCategories()
  const { t } = useT()
  // Category names are admin-authored CONTENT, not UI copy — they come off the
  // category document's own i18n sub-document, never from a t() key.
  const { tc } = useContentTranslation()

  // No query and no category = the home/browse experience (hero, categories,
  // sectioned rows). Either one active = a flat results view, same as a
  // real store's search/category page.
  const browsing = !q && !category

  // The price inputs are wired straight into the query key, so without this
  // every keystroke is its own request — typing "1500" fired four searches,
  // three of which were for prices the shopper was still in the middle of
  // typing. Caching alone doesn't fix that: each intermediate value is a
  // genuinely distinct key, so each one really does miss.
  const [debouncedMin, setDebouncedMin] = useState("")
  const [debouncedMax, setDebouncedMax] = useState("")
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedMin(minPrice)
      setDebouncedMax(maxPrice)
    }, PRICE_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [minPrice, maxPrice])

  const { products, loading } = useProducts(
    browsing ? { limit: HOME_BATCH_LIMIT } : { q, category, minPrice: debouncedMin, maxPrice: debouncedMax }
  )

  // Rows are ordered by the admin's own category sort order, not by whatever
  // order products happened to come back in — the storefront should read the
  // way the admin arranged the taxonomy.
  const homeSections = useMemo(() => {
    if (!browsing) return []
    const byCategory = {}
    for (const p of products) (byCategory[String(p.category)] ||= []).push(p)
    return categories
      .filter((c) => byCategory[String(c._id)]?.length)
      .map((c) => ({
        category: tc(c, "name"),
        slug: c.slug,
        products: byCategory[String(c._id)].slice(0, SECTION_SIZE),
      }))
  }, [browsing, products, categories, tc])

  const handleCategorySelect = (nextCategory) => {
    const next = new URLSearchParams(searchParams)
    if (nextCategory) next.set("category", nextCategory)
    else next.delete("category")
    setSearchParams(next)
  }

  const clearFilters = () => {
    setMinPrice("")
    setMaxPrice("")
  }

  const clearAll = () => setSearchParams({})

  const hasPriceFilter = minPrice || maxPrice

  // Falls back to the raw slug from the URL when the category list hasn't
  // arrived yet (or the slug is stale) — same behaviour as before, just with
  // the localized name preferred over the stored English one.
  const activeCategoryLabel = tc(categories.find((c) => c.slug === category), "name") || category

  return (
    <StoreShell>
      <div className="section-container py-4 sm:py-6">
        {browsing ? (
          <>
            <HeroCarousel />

            <div className="mt-6">
              <CategoryRail activeCategory={category} onSelect={handleCategorySelect} />
            </div>

            <div className="mt-8 space-y-8">
              {recentlyViewed.length > 0 && <ProductRail title={t("store.rail.recentlyViewed")} products={recentlyViewed} />}

              {loading ? (
                <div className="-mx-4 grid grid-cols-2 gap-2 px-2.5 sm:mx-0 sm:grid-cols-3 sm:gap-3 sm:px-0 lg:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-[var(--overlay-5)]" />
                  ))}
                </div>
              ) : (
                homeSections.map((section) => (
                  <ProductRail
                    key={section.slug}
                    title={section.category}
                    products={section.products}
                    seeAllHref={`/?category=${encodeURIComponent(section.slug)}`}
                  />
                ))
              )}
            </div>
          </>
        ) : (
          <>
            <div className="mb-4">
              <CategoryRail activeCategory={category} onSelect={handleCategorySelect} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                <SearchIcon size={14} />
                {q ? (
                  <SentenceWithTerm template={t("store.results.forQuery")} token="{query}">
                    &ldquo;{q}&rdquo;
                  </SentenceWithTerm>
                ) : (
                  <SentenceWithTerm template={t("store.results.browsingCategory")} token="{category}">
                    {activeCategoryLabel}
                  </SentenceWithTerm>
                )}
              </div>
              <button type="button" onClick={clearAll} className="flex items-center gap-0.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">
                <X size={12} /> {t("common.clear")}
              </button>
              <Button
                type="button"
                variant={hasPriceFilter ? "primary" : "outline"}
                size="sm"
                className="ml-auto"
                onClick={() => setFiltersOpen((o) => !o)}
              >
                <SlidersHorizontal size={14} /> {t("store.filters.price")}
              </Button>
            </div>

            {filtersOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="card mt-3 flex flex-wrap items-end gap-3 p-4"
              >
                <div className="w-28">
                  <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("store.filters.minPrice")}</label>
                  {/* The "0" placeholder stays a literal: this is a type=number
                      field, so the digit a user types is ASCII in every language
                      and a localized numeral would only mislead. */}
                  <Input type="number" min="0" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="0" />
                </div>
                <div className="w-28">
                  <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">{t("store.filters.maxPrice")}</label>
                  <Input type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder={t("store.filters.anyPrice")} />
                </div>
                {hasPriceFilter && (
                  <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                    <X size={14} /> {t("store.filters.clearPrice")}
                  </Button>
                )}
              </motion.div>
            )}

            <div className="mt-6">
              {loading ? (
                <div className="-mx-4 grid grid-cols-2 gap-2 px-2.5 sm:mx-0 sm:grid-cols-3 sm:gap-3 sm:px-0 lg:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-[var(--overlay-5)]" />
                  ))}
                </div>
              ) : products.length === 0 ? (
                <EmptyState icon={SearchIcon} title={t("store.results.emptyTitle")} description={t("store.results.emptyBody")} />
              ) : (
                <motion.div
                  initial="hidden"
                  animate="visible"
                  variants={stagger(0.03)}
                  className="-mx-4 grid grid-cols-2 gap-2 px-2.5 sm:mx-0 sm:grid-cols-3 sm:gap-3 sm:px-0 lg:grid-cols-4"
                >
                  {products.map((p) => (
                    <motion.div key={p._id} variants={fadeUp}>
                      <ProductCard product={p} />
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </div>
          </>
        )}
      </div>
    </StoreShell>
  )
}
