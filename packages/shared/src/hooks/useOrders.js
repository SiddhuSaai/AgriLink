import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// Same endpoint for both roles — the server scopes by buyer vs farmer based on
// the caller's own role, so this hook doesn't need to know which, and one
// cache key covers both (a session is one role, and every login purges the
// cache anyway). enabled=false still skips the fetch-on-mount for an anonymous
// visitor on the public storefront, whose orders request would just 401.
export function useOrders(enabled = true) {
  const { data, error, loading, refresh } = useQuery(
    qk.orderList(),
    () => api.get("/orders").then(({ orders }) => orders),
    { enabled, staleTime: STALE.orders }
  )

  const checkout = useCallback(async (deliveryAddress) => {
    const result = await api.post("/orders/checkout", { deliveryAddress })
    // Checkout is the single widest-reaching write in the app: it creates
    // orders, empties the cart, and decrements per-variant stock inside one
    // transaction. Every one of those is visible somewhere else in the UI, so
    // all of it goes stale together — the product lists and detail pages
    // because their stock counts and "Out of stock" buttons just changed, the
    // stats because revenue did.
    invalidate([qk.orders, qk.cart, qk.products, qk.stats])
    return result.orders
  }, [])

  const updateStatus = useCallback(async (id, status) => {
    await api.put(`/orders/${id}/status`, { status })
    // Rejecting an order returns its stock to the variant it came from, so
    // product lists are stale for the same reason as at checkout — not just
    // the order list.
    invalidate([qk.orders, qk.products, qk.stats])
  }, [])

  return { orders: data || [], loading, error, refresh, checkout, updateStatus }
}
