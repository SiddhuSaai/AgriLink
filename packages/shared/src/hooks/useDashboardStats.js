import { api } from "../lib/api.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// The role-aware $facet rollup — farmer sales vs admin platform-wide, decided
// server-side from the caller's role.
//
// This is the most expensive single query the app makes (one aggregation
// pipeline over orders and products) and the farmer dashboard is the app's
// home screen, so it was previously re-run on every single return to it.
// Cached like everything else, and invalidated by name from every write that
// can actually move a number in it (see the qk.stats entries in useOrders,
// useOffers and useMyProducts) rather than by a blanket timer.
export function useDashboardStats() {
  const { data, error, loading, refresh } = useQuery(
    qk.dashboardStats(),
    () => api.get("/stats/dashboard"),
    { staleTime: STALE.stats }
  )

  return { stats: data || null, loading, error, refresh }
}
