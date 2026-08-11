import { MAX_FILE_BYTES, MAX_FILES } from "./upload.js"
import { t as translate } from "../i18n/index.js"

export function notFoundHandler(req, res) {
  const error = translate(req.lang || "en", "errors.http.noRoute", { method: req.method, path: req.path })
  res.status(404).json({ error })
}

// Translates the errors that actually reach here into something a user can act
// on. Without this, a too-large photo surfaces in the UI as the literal string
// "File too large" with a 500 status, and a duplicate phone number surfaces as
// a raw MongoDB "E11000 duplicate key error collection: ..." dump.
//
// `lang` is threaded in rather than read off `req.t`: express calls the error
// handler with whatever `req` it has, and a failure early enough in the chain
// could in principle arrive before localeMiddleware ran. i18n's own t() takes
// the language explicitly and falls back to English on its own, so there is no
// branch here that could leak a raw key path to the client.
function describe(err, lang) {
  if (err.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      return { status: 413, message: translate(lang, "errors.upload.fileTooLarge", { limit: Math.round(MAX_FILE_BYTES / 1024 / 1024) }) }
    }
    if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
      return { status: 400, message: translate(lang, "errors.upload.tooManyFiles", { max: MAX_FILES }) }
    }
    return { status: 400, message: translate(lang, "errors.upload.failed", { reason: err.message }) }
  }

  // Mongoose validation — surface the field-level messages, not the wrapper.
  if (err.name === "ValidationError") {
    const details = Object.values(err.errors || {})
      .map((e) => e.message)
      .join(". ")
    return { status: 400, message: details || translate(lang, "errors.validation.invalidFields") }
  }

  if (err.name === "CastError") {
    return { status: 400, message: translate(lang, "errors.validation.invalidValue", { value: err.value, field: err.path }) }
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0]
    return {
      status: 409,
      message: field
        ? translate(lang, "errors.duplicate.field", { field })
        : translate(lang, "errors.duplicate.record"),
    }
  }

  // CORS rejection from app.js — a 500 here reads as "the server is broken"
  // when the real cause is a missing origin in CLIENT_ORIGIN.
  if (/not allowed/i.test(err.message) && /^Origin /.test(err.message)) {
    return { status: 403, message: translate(lang, "errors.cors.originNotAllowed", { reason: err.message }) }
  }

  // err.message is already localized for anything thrown deliberately by a
  // controller (those throw with req.t applied). Anything else reaching here
  // is a genuine bug, and the generic message is what the client should see.
  return { status: err.status || 500, message: err.message || translate(lang, "errors.server.internal") }
}

export function errorHandler(err, req, res, _next) {
  const { status, message } = describe(err, req.lang || "en")

  // 4xx are the client's problem and expected in normal operation; only log a
  // stack for the 5xx that actually indicate a bug worth investigating.
  if (status >= 500) console.error(err)
  else console.warn(`[${status}] ${req.method} ${req.path} — ${message}`)

  // Streaming endpoints (chat SSE) may already have flushed headers by the
  // time something throws — writing a JSON body then would corrupt the stream.
  if (res.headersSent) return res.end()

  res.status(status).json({ error: message })
}
