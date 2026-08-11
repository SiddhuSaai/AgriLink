import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// Keyed per role tab — see useAdminProducts.js for why the per-key split
// matters more than the hand-rolled list-clearing it replaces.
//
// One behaviour worth stating: on a failed *revalidation* of a key that
// already has rows, the previous rows stay on screen alongside the error
// rather than being wiped. The old code cleared, with the reasoning that an
// empty list renders "No farmers yet" — asserting there are none rather than
// that the request failed. That reasoning still holds and is still satisfied:
// a first load has no data to fall back on, so a failure there does surface as
// an error state. What changed is that a transient network blip during a
// background refresh no longer throws away a good list.
export function useAdminUsers(role) {
  const { data, error, loading, refresh } = useQuery(
    qk.adminUserList(role),
    () => api.get(`/admin/users${role ? `?role=${role}` : ""}`).then(({ users }) => users),
    { staleTime: STALE.adminLists }
  )

  const verifyFarmer = useCallback(async (id, verified) => {
    await api.put(`/admin/users/${id}/verify`, { verified })
    // The verified badge is shown to buyers on the product page (GET
    // /products/:id populates owner.verified — see products.controller.js
    // getOne), so this write reaches past the admin app into the storefront's
    // cached product entries.
    invalidate([qk.adminUsers, qk.products, qk.stats])
  }, [])

  return { users: data || [], loading, error, refresh, verifyFarmer }
}
