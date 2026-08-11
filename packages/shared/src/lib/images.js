import { API_URL } from "./api.js"

// Every GridFS image URL in the app is built here.
//
// These were previously spelled out inline at eight call sites
// (`${API_URL}/api/products/images/${p.images[0]}`) across all three apps, so
// nothing could be done about images globally — adding a size hint, a
// placeholder, or a prefetch meant finding and editing all eight. Routing them
// through one module is what makes the caching below possible at all.
//
// The bytes behind a GridFS id never change (a product edit uploads a NEW file
// and swaps the id — see products.controller.js), which is why the server can
// answer these with `Cache-Control: public, max-age=31536000, immutable` and
// why a URL, once loaded, is good for the life of the session.

export function productImageUrl(source, index = 0) {
  if (!source) return null
  const id = typeof source === "string" ? source : source.images?.[index]
  return id ? `${API_URL}/api/products/images/${id}` : null
}

export function productImageUrls(product) {
  return (product?.images || []).map((id) => `${API_URL}/api/products/images/${id}`)
}

export function categoryImageUrl(source) {
  if (!source) return null
  const id = typeof source === "string" ? source : source.image
  return id ? `${API_URL}/api/categories/images/${id}` : null
}

export function bannerImageUrl(source) {
  if (!source) return null
  const id = typeof source === "string" ? source : source.image
  return id ? `${API_URL}/api/banners/images/${id}` : null
}

// URLs that have decoded successfully at least once this session.
//
// The server's immutable Cache-Control already stops the *network* request on
// a revisit, but that isn't the jank the user actually sees: a remounted <img>
// still starts at opacity 0, runs its fade-in, and pops. Knowing a URL is
// already in the browser cache lets <Img> skip the placeholder and the
// transition entirely and paint it at full opacity on the first frame, which
// is the difference between "loads fast" and "was already there".
const loaded = new Set()
const failed = new Set()

export function isImageLoaded(url) {
  return !!url && loaded.has(url)
}

export function isImageFailed(url) {
  return !!url && failed.has(url)
}

export function markImageLoaded(url) {
  if (url) {
    loaded.add(url)
    failed.delete(url)
  }
}

export function markImageFailed(url) {
  if (url) failed.add(url)
}

// Warm the browser cache for images that are about to matter — the next
// carousel slide, the product page a shopper is hovering. Resolves either way;
// a prefetch that fails is not an error anyone should hear about.
export function prefetchImage(url) {
  return new Promise((resolve) => {
    if (!url || loaded.has(url) || failed.has(url)) return resolve(false)
    const img = new Image()
    img.decoding = "async"
    img.onload = () => {
      markImageLoaded(url)
      resolve(true)
    }
    img.onerror = () => {
      markImageFailed(url)
      resolve(false)
    }
    img.src = url
  })
}

export function prefetchImages(urls) {
  return Promise.all((urls || []).filter(Boolean).map(prefetchImage))
}

// Clears only the failure memory. Called after a re-upload, so an image that
// 404'd before its bytes existed gets another chance instead of showing the
// fallback icon forever. Successful loads are never cleared — the ids really
// are immutable.
export function resetImageFailures() {
  failed.clear()
}
