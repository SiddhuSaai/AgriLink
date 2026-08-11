import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

// Public marketplace browse — search + filters. Destructuring the filter
// object into primitives for the dependency arrays (rather than depending on
// the object itself) means callers can pass a fresh inline object each
// render without triggering a refetch loop.
export function useProducts({ q, mode, category, minPrice, maxPrice } = {}) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const refresh = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (q) params.set("q", q)
    if (mode) params.set("mode", mode)
    if (category) params.set("category", category)
    if (minPrice !== undefined && minPrice !== "") params.set("minPrice", minPrice)
    if (maxPrice !== undefined && maxPrice !== "") params.set("maxPrice", maxPrice)

    return api
      .get(`/products?${params.toString()}`)
      .then(({ products }) => setProducts(products))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [q, mode, category, minPrice, maxPrice])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { products, loading, error, refresh }
}
