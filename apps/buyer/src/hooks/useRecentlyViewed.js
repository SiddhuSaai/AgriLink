import { useCallback, useEffect, useState } from "react"
import { useProducts } from "@shared/hooks/useProducts.js"

const STORAGE_KEY = "agrilink.recentlyViewed"
const MAX_ITEMS = 12

// Client-side only (localStorage), no backend model — this is a browse aid,
// not data that needs to survive a device switch. It works identically logged
// in or logged out, so a product viewed anonymously still shows up after login.
//
// Only IDS are stored, and the products are resolved from the API. An earlier
// version cached a denormalized snapshot per product to save a round trip,
// which meant the rail kept rendering listings that had since been deleted or
// moderated away — clicking one led to a 404, and no amount of server-side
// cleanup could fix it because the stale copy lived in the user's browser.
// Resolving live makes the rail self-healing: ids the server doesn't return
// are dropped from storage automatically.
//
// Resolution goes through the shared useProducts hook, so the round trip is
// now paid once per set of ids rather than on every single return to the home
// page — which, for a rail that sits on the storefront's landing screen, was
// the most frequently repeated request in the whole app.
function readIds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // Migrates the old snapshot-object format transparently — an existing
    // user's history is preserved rather than silently wiped on upgrade.
    return parsed.map((entry) => (typeof entry === "string" ? entry : entry?._id)).filter(Boolean).slice(0, MAX_ITEMS)
  } catch {
    return []
  }
}

function writeIds(ids) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Storage full or unavailable (private browsing) — fail silently, this is
    // a convenience feature and must never break the page.
  }
}

export function useRecentlyViewed() {
  const [ids, setIds] = useState(readIds)

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) setIds(readIds())
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  const idsParam = ids.join(",")

  const { products, error, loading } = useProducts({
    ids: idsParam,
    enabled: ids.length > 0,
  })

  // Prune ids the server no longer recognises. Guarded on an actual length
  // difference so it can't loop: writing an equal-length list back would
  // change `idsParam`'s identity, re-run the query, and prune again forever.
  //
  // The `error` guard is what separates "every one of these listings is gone"
  // (prune to empty — correct) from "the request failed" (leave storage alone
  // — the ids are probably fine and wiping them would silently destroy the
  // user's history over a dropped connection). An empty `products` alone
  // cannot tell those apart.
  useEffect(() => {
    if (!ids.length || loading || error) return
    if (products.length === ids.length) return
    const live = products.map((p) => String(p._id))
    writeIds(live)
    setIds(live)
  }, [products, ids.length, loading, error])

  const addRecentlyViewed = useCallback((product) => {
    if (!product?._id) return
    const id = String(product._id)
    setIds((prev) => {
      const next = [id, ...prev.filter((p) => p !== id)].slice(0, MAX_ITEMS)
      writeIds(next)
      return next
    })
  }, [])

  // Offline or API down — render nothing rather than stale data.
  return { recentlyViewed: ids.length && !error ? products : [], addRecentlyViewed }
}
