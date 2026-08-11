import multer from "multer"

export const MAX_FILE_BYTES = 8 * 1024 * 1024
// Must be >= Product's MAX_IMAGES, or multer rejects the request before the
// controller ever sees it and the seller gets multer's terse wording instead
// of the real limit.
export const MAX_FILES = 6

// Memory storage, not disk: the bytes go straight into GridFS (see
// lib/gridfs.js), so writing them to the server's filesystem first would just
// add a temp file to clean up — and on a serverless/container host there may
// not be a writable disk at all.
//
// 8MB per file rather than 20: a phone camera photo is comfortably under that,
// and the whole app has to fit in a 512MB free-tier cluster alongside every
// document, order and embedding.
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: MAX_FILES },
})
