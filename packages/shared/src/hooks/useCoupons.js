import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// Admin-only CRUD for promo codes — there is no public read hook for this
// resource (see server/src/controllers/coupons.controller.js): a buyer never
// browses a list of codes, they type one into the cart, which goes through
// useCart's applyCoupon/removeCoupon instead. This hook exists purely for the
// admin Coupons page.
export function useCoupons() {
  const { data, error, loading, refresh } = useQuery(
    qk.adminCoupons(),
    () => api.get("/coupons").then(({ coupons }) => coupons),
    { staleTime: STALE.adminLists }
  )

  const afterWrite = useCallback(() => {
    invalidate(qk.adminCoupons())
  }, [])

  const create = useCallback(
    async (fields) => {
      await api.post("/coupons", fields)
      afterWrite()
    },
    [afterWrite]
  )

  const update = useCallback(
    async (id, fields) => {
      await api.put(`/coupons/${id}`, fields)
      afterWrite()
    },
    [afterWrite]
  )

  const remove = useCallback(
    async (id) => {
      await api.del(`/coupons/${id}`)
      afterWrite()
    },
    [afterWrite]
  )

  return { coupons: data || [], loading, error, refresh, create, update, remove }
}
