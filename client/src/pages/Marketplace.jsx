import { useState } from "react"
import { motion } from "framer-motion"
import { Search as SearchIcon, SlidersHorizontal, X } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { ProductCard } from "../components/marketplace/ProductCard.jsx"
import { Input, Button, EmptyState } from "../components/ui/Primitives.jsx"
import { useProducts } from "../hooks/useProducts.js"
import { PRODUCT_CATEGORIES } from "../lib/constants.js"
import { stagger, fadeUp } from "../lib/animations.js"

export function Marketplace() {
  const [queryInput, setQueryInput] = useState("")
  const [activeQuery, setActiveQuery] = useState("")
  const [category, setCategory] = useState("")
  const [minPrice, setMinPrice] = useState("")
  const [maxPrice, setMaxPrice] = useState("")
  const [filtersOpen, setFiltersOpen] = useState(false)

  // Category/price apply immediately (plain Mongo filters, cheap); the
  // text query only applies on submit so we're not re-embedding on every
  // keystroke.
  const { products, loading } = useProducts({ q: activeQuery, category, minPrice, maxPrice })

  const handleSearch = (e) => {
    e.preventDefault()
    setActiveQuery(queryInput.trim())
  }

  const clearFilters = () => {
    setCategory("")
    setMinPrice("")
    setMaxPrice("")
  }

  const hasFilters = category || minPrice || maxPrice

  return (
    <AppShell title="Marketplace">
      <form onSubmit={handleSearch} className="flex gap-2">
        <Input
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          placeholder='Try "organic tomatoes" or "fresh mangoes"...'
          className="flex-1"
        />
        <Button type="submit" size="md">
          <SearchIcon size={16} />
        </Button>
        <Button type="button" variant={hasFilters ? "primary" : "outline"} onClick={() => setFiltersOpen((o) => !o)}>
          <SlidersHorizontal size={16} />
        </Button>
      </form>

      {filtersOpen && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="card mt-3 flex flex-wrap items-end gap-3 p-4"
        >
          <div className="min-w-[10rem] flex-1">
            <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] px-3 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-brand-500)]"
            >
              <option value="">All categories</option>
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="w-28">
            <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">Min ₹</label>
            <Input type="number" min="0" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="0" />
          </div>
          <div className="w-28">
            <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">Max ₹</label>
            <Input type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Any" />
          </div>
          {hasFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              <X size={14} /> Clear
            </Button>
          )}
        </motion.div>
      )}

      <div className="mt-6">
        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-[var(--overlay-5)]" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState icon={SearchIcon} title="No products found" description="Try a different search term or clear your filters." />
        ) : (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={stagger(0.03)}
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
          >
            {products.map((p) => (
              <motion.div key={p._id} variants={fadeUp}>
                <ProductCard product={p} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </AppShell>
  )
}
