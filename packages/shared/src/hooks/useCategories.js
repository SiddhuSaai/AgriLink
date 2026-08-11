import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"
import { resetImageFailures } from "../lib/images.js"

// The admin-managed product taxonomy, shared by all three apps: the buyer
// storefront's category rail and drawer, and every seller's product-form
// dropdown, all read from here rather than from a hardcoded array.
//
// This hook used to hand-roll its own `cache` + `inflight` pair and a
// `agrilink:categories-updated` window event, because it was the one list the
// storefront home page would otherwise fetch three or four times over (rail +
// drawer + form). That mechanism was right, and it is now the shared one every
// hook uses — the module-level Map in lib/queryCache.js is the same idea with
// request de-duplication, subscriptions and prefix invalidation done once.
//
// One real change: the old cache never expired at all for the life of the
// page. It now revalidates after five minutes, which is still generous for a
// taxonomy an admin edits by hand.

// Kept as a named export because it is the honest name for what callers want,
// and because anything outside this module that edits categories (a future
// bulk import, a script) shouldn't need to know the key spelling.
export function invalidateCategories() {
  invalidate(qk.categories)
}

// Public read — used by the storefront and the seller's product form.
export function useCategories() {
  const { data, error, loading, refresh } = useQuery(
    qk.categoryList(),
    () => api.get("/categories").then(({ categories }) => categories),
    { staleTime: STALE.categories }
  )

  return { categories: data || [], loading, error, refresh }
}

// Admin CRUD. Separate hook from the public one because it hits a different
// endpoint (includes inactive categories and a per-category product count) and
// because loading write helpers into every storefront page would be pointless.
export function useAdminCategories() {
  const { data, error, loading, refresh } = useQuery(
    qk.adminCategories(),
    () => api.get("/categories/admin").then(({ categories }) => categories),
    { staleTime: STALE.categories }
  )

  // `qk.categories` is the prefix for BOTH the public list and the admin one,
  // so a single invalidate covers the admin's own table and every storefront
  // rail and seller dropdown currently mounted. Products go too: renaming a
  // category cascades `categoryName` onto every product it owns via one
  // updateMany (see categories.controller.js), so cached product rows carry a
  // name that is now wrong.
  const afterWrite = useCallback(() => {
    resetImageFailures()
    invalidate([qk.categories, qk.products])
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
      await api.postForm("/categories", toFormData(fields, imageFile))
      afterWrite()
    },
    [afterWrite]
  )

  const update = useCallback(
    async (id, fields, imageFile) => {
      await api.putForm(`/categories/${id}`, toFormData(fields, imageFile))
      afterWrite()
    },
    [afterWrite]
  )

  const remove = useCallback(
    async (id) => {
      await api.del(`/categories/${id}`)
      afterWrite()
    },
    [afterWrite]
  )

  const addStarterSet = useCallback(async () => {
    const result = await api.post("/categories/starter")
    afterWrite()
    return result
  }, [afterWrite])

  return { categories: data || [], loading, error, refresh, create, update, remove, addStarterSet }
}

// Re-exported from lib/images.js, which is now the single place every GridFS
// URL in the app is built. Kept here so the ~4 existing import sites don't all
// have to change, and because reaching for it from the categories hook is the
// natural instinct.
export { categoryImageUrl } from "../lib/images.js"
