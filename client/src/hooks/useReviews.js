import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

export function useReviews(productId) {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    if (!productId) return
    setLoading(true)
    return api
      .get(`/reviews/product/${productId}`)
      .then(({ reviews }) => setReviews(reviews))
      .finally(() => setLoading(false))
  }, [productId])

  useEffect(() => {
    refresh()
  }, [refresh])

  const create = useCallback(
    async ({ orderId, rating, comment }) => {
      await api.post("/reviews", { productId, orderId, rating, comment })
      await refresh()
    },
    [productId, refresh]
  )

  return { reviews, loading, refresh, create }
}
