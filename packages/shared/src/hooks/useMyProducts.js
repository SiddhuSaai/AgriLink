import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"
import { resetImageFailures } from "../lib/images.js"

function toFormData(fields, images) {
  const formData = new FormData()
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) formData.append(key, value)
  })
  ;(images || []).forEach((file) => formData.append("images", file))
  return formData
}

// A farmer's own listings — full CRUD, including the pending/rejected ones the
// public marketplace hides. Create/update take multipart form data (images).
//
// A short stale window here on purpose: this is the one list its owner is
// actively editing, so it should track closely. The win from caching it is
// tabbing between Dashboard, My Products and Orders without the grid
// re-skeletoning each time, not avoiding the request entirely.
export function useMyProducts() {
  const { data, error, loading, refresh } = useQuery(
    qk.myProducts(),
    () => api.get("/products/mine").then(({ products }) => products),
    { staleTime: STALE.myProducts }
  )

  // A farmer's write is visible in four other places: their own list, the
  // public storefront grids, the product page, and both dashboards' rollups.
  // Listing them once here is the point of the shared cache — the old version
  // could only refresh its own local state and left every other screen stale
  // until it happened to remount.
  const afterWrite = useCallback(() => {
    // New GridFS ids after an image change: let anything that previously 404'd
    // (an id whose bytes weren't written yet) try again rather than showing
    // the fallback icon for the rest of the session.
    resetImageFailures()
    invalidate([qk.myProducts(), qk.products, qk.stats, qk.adminProducts])
  }, [])

  const create = useCallback(
    async (fields, images) => {
      await api.postForm("/products", toFormData(fields, images))
      afterWrite()
    },
    [afterWrite]
  )

  const update = useCallback(
    async (id, fields, images) => {
      await api.putForm(`/products/${id}`, toFormData(fields, images))
      afterWrite()
    },
    [afterWrite]
  )

  const remove = useCallback(
    async (id) => {
      await api.del(`/products/${id}`)
      afterWrite()
    },
    [afterWrite]
  )

  return { products: data || [], loading, error, refresh, create, update, remove }
}
