import { GridFSBucket } from "mongodb"
import { Readable } from "node:stream"
import { getDB } from "../config/db.js"

let bucket = null
function getBucket() {
  if (!bucket) bucket = new GridFSBucket(getDB(), { bucketName: "uploads" })
  return bucket
}

export function uploadBuffer(buffer, filename, contentType) {
  return new Promise((resolve, reject) => {
    const uploadStream = getBucket().openUploadStream(filename, { contentType })
    Readable.from(buffer)
      .pipe(uploadStream)
      .on("error", reject)
      .on("finish", () => resolve(uploadStream.id))
  })
}

export function openDownloadStream(fileId) {
  return getBucket().openDownloadStream(fileId)
}

// One year, immutable. Safe because a GridFS id is effectively content-
// addressed here: nothing ever overwrites the bytes behind an existing id — a
// product/category/banner edit uploads a NEW file and swaps the reference (see
// products.controller.js `update`). So a URL, once fetched, is correct forever
// and the browser never needs to revalidate it.
const IMMUTABLE = "public, max-age=31536000, immutable"

// A miss is worth caching too, just briefly. Without this, a listing whose
// photo has been deleted or moderated away re-requests the missing file on
// every single render — and with dozens of product cards on a browse page that
// is a far more expensive loop than the successful path it replaced. Five
// minutes is long enough to collapse that storm, short enough that an image
// still being written by a background upload isn't written off for long.
const MISS = "public, max-age=300"

// Streams one GridFS file to an HTTP response with the caching policy above.
//
// This was copy-pasted three times (products, categories, banners) with the
// headers spelled out in each. Sharing it means the policy — including the
// `Vary` removal below, which is easy to miss — is stated once and cannot
// drift between the three routes.
export function streamImageTo(res, fileId) {
  const stream = openDownloadStream(fileId)

  stream.on("file", (file) => {
    res.setHeader("Content-Type", file.contentType || "application/octet-stream")
    res.setHeader("Cache-Control", IMMUTABLE)
    // localeMiddleware adds `Vary: Accept-Language` to every response, which is
    // right for JSON the server writes prose into and actively harmful here:
    // these bytes are identical in every language, and varying on the header
    // splits one immutable image into a separate cache entry per distinct
    // Accept-Language string — then misses all of them the moment a user
    // switches language in-app. `Vary: Origin` (set by cors) is preserved.
    const vary = res.getHeader("Vary")
    const kept = String(vary || "")
      .split(",")
      .map((v) => v.trim())
      .filter((v) => v && v.toLowerCase() !== "accept-language")
    if (kept.length) res.setHeader("Vary", kept.join(", "))
    else res.removeHeader("Vary")
  })

  stream.on("error", () => {
    if (!res.headersSent) {
      res.setHeader("Cache-Control", MISS)
      res.status(404).end()
      return
    }
    // Bytes are already flowing and the 200 + immutable headers are gone, so
    // there is no status left to correct. DESTROY rather than end(): end()
    // completes the response normally, so the browser accepts a truncated
    // image as the whole file and — because we told it the answer is immutable
    // for a year — caches the broken bytes and never asks again. Destroying
    // aborts the transfer, which the browser treats as a failed load (and
    // Img's onError fallback catches).
    res.destroy()
  })

  stream.pipe(res)
}

// The same short-lived negative caching for a request that never even reaches
// GridFS because the id isn't a valid ObjectId.
export function sendImageNotFound(res) {
  res.setHeader("Cache-Control", MISS)
  return res.status(404).end()
}

export async function deleteFile(fileId) {
  await getBucket().delete(fileId)
}
