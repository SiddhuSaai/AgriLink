import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

export function useAdminProducts(status) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    setLoading(true)
    const q = status ? `?status=${status}` : ""
    return api
      .get(`/admin/products${q}`)
      .then(({ products }) => setProducts(products))
      .finally(() => setLoading(false))
  }, [status])

  useEffect(() => {
    refresh()
  }, [refresh])

  const moderate = useCallback(
    async (id, newStatus) => {
      await api.put(`/admin/products/${id}/moderate`, { status: newStatus })
      await refresh()
    },
    [refresh]
  )

  return { products, loading, refresh, moderate }
}
