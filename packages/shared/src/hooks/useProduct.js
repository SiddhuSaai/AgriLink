import { api } from "../lib/api.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// One product, keyed by id. This is the entry that makes the storefront's most
// common loop — grid → product → back → another product → back — stop hitting
// the network for anything already seen. Returning to a listing inside the
// stale window renders from cache with no request at all; past it, the cached
// copy still paints immediately while a revalidation runs behind it, so stock
// and price stay honest without ever raising a skeleton twice for the same
// listing.
export function useProduct(id) {
  const { data, error, loading, validating, refresh } = useQuery(
    qk.productDetail(id),
    () => api.get(`/products/${id}`).then(({ product }) => product),
    { enabled: !!id, staleTime: STALE.productDetail }
  )

  return { product: data || null, loading, error, validating, refresh }
}
