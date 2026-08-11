import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// Keyed per status tab, so each tab is its own cache entry.
//
// That keying is what preserves the guarantee the old version had to enforce
// by hand — it cleared its list on every fetch specifically so the previous
// tab's rows couldn't be left on screen under the newly-selected tab's label.
// Separate entries make that structurally impossible: the Verified key never
// holds Pending's rows. `keepPreviousData` is deliberately left off for the
// same reason. The payoff is that flipping back to a tab already visited is
// instant instead of a fresh round trip.
export function useAdminProducts(status) {
  const { data, error, loading, refresh } = useQuery(
    qk.adminProductList(status),
    () => api.get(`/admin/products${status ? `?status=${status}` : ""}`).then(({ products }) => products),
    { staleTime: STALE.adminLists }
  )

  const moderate = useCallback(async (id, newStatus) => {
    await api.put(`/admin/products/${id}/moderate`, { status: newStatus })
    // Every status tab at once, not just the one on screen: moderating moves a
    // listing BETWEEN tabs, so the row has to leave the current list and
    // appear in another. Prefix invalidation (`adminProducts`) covers tabs the
    // admin has visited but isn't looking at right now.
    //
    // Also the public storefront and the product page: rejecting is what
    // actually hides a listing from buyers.
    invalidate([qk.adminProducts, qk.products, qk.stats])
  }, [])

  return { products: data || [], loading, error, refresh, moderate }
}
