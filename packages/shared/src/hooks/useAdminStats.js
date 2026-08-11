import { api } from "../lib/api.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// Platform-wide $facet stats, unscoped across all users. Same treatment as the
// farmer dashboard's rollup: cached so returning to the admin home doesn't
// re-run the aggregation, and invalidated by name from the admin writes that
// can move its numbers (verify farmer, moderate product).
export function useAdminStats() {
  const { data, error, loading, refresh } = useQuery(qk.adminStats(), () => api.get("/admin/stats"), {
    staleTime: STALE.stats,
  })

  return { stats: data || null, loading, error, refresh }
}
