import { useMemo } from "react"
import { api } from "../lib/api.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// Public marketplace browse — search + filters.
//
// Cached per filter combination, which is what makes the storefront's two
// heaviest navigations free: tapping a product and pressing back re-renders
// the same grid instantly, and returning to a category the shopper already
// visited doesn't re-fetch. The key is derived from the filter *values*, not
// the object's identity, so callers can keep passing a fresh inline object
// every render — that was already true of the old dependency-array version
// and stays true here.
// `ids` resolves a specific set of listings (the buyer app's recently-viewed
// rail); `enabled` lets a caller mount the hook and genuinely fire nothing —
// the search overlay with an empty box, which must not fetch a default list
// just to throw it away. Neither participates in the fetch beyond that:
// `enabled` is not part of the cache key, because "not asking right now"
// doesn't change what the answer would be.
export function useProducts({ q, mode, category, minPrice, maxPrice, limit, ids, enabled = true } = {}) {
  const filters = useMemo(
    () => ({ q, mode, category, minPrice, maxPrice, limit, ids }),
    [q, mode, category, minPrice, maxPrice, limit, ids]
  )

  const { data, error, loading, validating, refresh } = useQuery(
    qk.productList(filters),
    () => {
      const params = new URLSearchParams()
      if (q) params.set("q", q)
      if (mode) params.set("mode", mode)
      if (category) params.set("category", category)
      if (minPrice !== undefined && minPrice !== "") params.set("minPrice", minPrice)
      if (maxPrice !== undefined && maxPrice !== "") params.set("maxPrice", maxPrice)
      if (limit) params.set("limit", limit)
      if (ids) params.set("ids", ids)

      // Deliberately does NOT prime qk.productDetail() from these results,
      // tempting as it looks. GET /products/:id populates `owner` and
      // `category` into full objects; the list endpoint leaves both as raw
      // ObjectIds (server/src/controllers/products.controller.js — compare
      // `getOne` to `list`). Seeding a detail entry from a list row would
      // therefore replace `owner: {name, verified}` with a bare id string and
      // blank out the "sold by" block on the product page until the real
      // fetch landed. The detail cache below already makes back-navigation
      // instant on its own; this shortcut only buys a first visit and pays
      // for it with a wrong render.
      return api.get(`/products?${params.toString()}`).then(({ products }) => products)
    },
    { enabled, staleTime: STALE.productList }
  )

  return { products: data || [], loading, error, validating, refresh }
}
