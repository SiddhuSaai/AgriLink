import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

// Same endpoint for both roles — the server scopes by buyer vs farmer based
// on the caller's own role, this hook doesn't need to know which.
export function useOrders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const refresh = useCallback(() => {
    return api
      .get("/orders")
      .then(({ orders }) => setOrders(orders))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const checkout = useCallback(
    async (deliveryAddress) => {
      setError("")
      const result = await api.post("/orders/checkout", { deliveryAddress })
      await refresh()
      return result.orders
    },
    [refresh]
  )

  const updateStatus = useCallback(
    async (id, status) => {
      setError("")
      await api.put(`/orders/${id}/status`, { status })
      await refresh()
    },
    [refresh]
  )

  return { orders, loading, error, refresh, checkout, updateStatus }
}
