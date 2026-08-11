import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

export function useProduct(id) {
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const refresh = useCallback(() => {
    if (!id) return
    setLoading(true)
    return api
      .get(`/products/${id}`)
      .then(({ product }) => setProduct(product))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { product, loading, error, refresh }
}
