import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"
import { bannerImageUrl, prefetchImages, resetImageFailures } from "../lib/images.js"

// Admin-managed hero-carousel slides. Same story as useCategories: this hook
// had its own hand-rolled module cache and `agrilink:banners-updated` window
// event, both now provided once by lib/queryCache.js.

export function invalidateBanners() {
  invalidate(qk.banners)
}

// Public read — the buyer storefront's hero carousel.
export function useBanners() {
  const { data, error, loading, refresh } = useQuery(
    qk.bannerList(),
    () =>
      api.get("/banners").then(({ banners }) => {
        // The carousel auto-advances, so slide 2 is needed a few seconds after
        // slide 1 paints. Warming them all up front means the rotation never
        // lands on a half-decoded image — these are large, full-width photos
        // and the pop is very visible. Fire-and-forget: a prefetch that fails
        // is not an error anyone should hear about, and the <Img> that
        // eventually renders it handles the failure on its own.
        prefetchImages(banners.map((b) => bannerImageUrl(b)))
        return banners
      }),
    { staleTime: STALE.banners }
  )

  return { banners: data || [], loading, error, refresh }
}

// Admin CRUD — a different endpoint (includes inactive banners + the linked
// product's display fields), so kept separate from the public hook above
// rather than loading write helpers into every storefront page.
export function useAdminBanners() {
  const { data, error, loading, refresh } = useQuery(
    qk.adminBanners(),
    () => api.get("/banners/admin").then(({ banners }) => banners),
    { staleTime: STALE.banners }
  )

  // `qk.banners` is the prefix for both the admin list and the public one, so
  // one call keeps the admin's own table and the storefront carousel in step.
  const afterWrite = useCallback(() => {
    resetImageFailures()
    invalidate(qk.banners)
  }, [])

  const toFormData = (fields, imageFile) => {
    const formData = new FormData()
    Object.entries(fields).forEach(([k, v]) => {
      if (v !== undefined && v !== null) formData.append(k, v)
    })
    if (imageFile) formData.append("image", imageFile)
    return formData
  }

  const create = useCallback(
    async (fields, imageFile) => {
      await api.postForm("/banners", toFormData(fields, imageFile))
      afterWrite()
    },
    [afterWrite]
  )

  const update = useCallback(
    async (id, fields, imageFile) => {
      await api.putForm(`/banners/${id}`, toFormData(fields, imageFile))
      afterWrite()
    },
    [afterWrite]
  )

  const remove = useCallback(
    async (id) => {
      await api.del(`/banners/${id}`)
      afterWrite()
    },
    [afterWrite]
  )

  return { banners: data || [], loading, error, refresh, create, update, remove }
}

// Re-exported from lib/images.js — see the same note in useCategories.js.
export { bannerImageUrl }
