import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// Reviews for one product, keyed by product id so a shopper moving between
// listings doesn't re-fetch the ones they've already read.
//
// `create` no longer awaits a refresh before returning. The old version did,
// with a comment explaining that `refresh` had to swallow its own errors or a
// failed reload would be reported to the user as "couldn't post your review"
// about a review that had in fact posted. That hazard is gone by construction
// here: `invalidate` only marks entries stale and re-runs them in the
// background, so nothing a refetch does can turn a successful write into a
// failure message.
export function useReviews(productId) {
  const { data, error, loading, refresh } = useQuery(
    qk.reviewList(productId),
    () => api.get(`/reviews/product/${productId}`).then(({ reviews }) => reviews),
    { enabled: !!productId, staleTime: STALE.reviews }
  )

  const create = useCallback(
    async ({ orderId, rating, comment }) => {
      await api.post("/reviews", { productId, orderId, rating, comment })
      // A review write also moves the product's denormalized ratingAvg /
      // ratingCount (server/src/controllers/reviews.controller.js), so the
      // product page's star line and every grid card showing it are stale too
      // — not just this review list.
      invalidate([qk.reviewList(productId), qk.productDetail(productId), qk.products])
    },
    [productId]
  )

  return { reviews: data || [], loading, error, refresh, create }
}
