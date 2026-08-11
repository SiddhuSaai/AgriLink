import { useProducts } from "@shared/hooks/useProducts.js"
import { useT } from "@shared/i18n/index.js"
import { ProductRail } from "./ProductRail.jsx"

// "More in <category>" under a product page — the standard ecommerce
// keep-shopping surface, and the one thing this page was missing that every
// real store has.
//
// Fetched with the SAME hook and therefore the same cache key shape the
// storefront's category results grid uses (`products:list:{category}`), so a
// shopper who arrived here from that category page gets this rail for free
// with no request at all, and tapping "view all" lands on an already-warm
// grid. That reuse is the reason this doesn't call the API directly.
//
// One extra is fetched beyond what the rail displays, because the current
// product is almost always in its own category's results and gets filtered
// out — without the +1 a full category would render one card short.
const RAIL_SIZE = 8

export function RelatedProducts({ categorySlug, categoryName, excludeId }) {
  const { t } = useT()
  const { products, loading } = useProducts({
    category: categorySlug,
    limit: RAIL_SIZE + 1,
    enabled: !!categorySlug,
  })

  if (!categorySlug) return null

  if (loading) {
    return (
      <div className="-mx-4 grid grid-cols-2 gap-2 px-2.5 sm:mx-0 sm:grid-cols-3 sm:gap-3 sm:px-0 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-[var(--overlay-5)]" />
        ))}
      </div>
    )
  }

  const related = products.filter((p) => String(p._id) !== String(excludeId)).slice(0, RAIL_SIZE)

  // A category with nothing else in it renders nothing rather than an empty
  // heading — "More in Vegetables" over a blank row reads as a broken page.
  if (!related.length) return null

  return (
    <ProductRail
      title={t("product.related.title", { category: categoryName })}
      products={related}
      seeAllHref={`/?category=${encodeURIComponent(categorySlug)}`}
    />
  )
}
