import { resolveLanguage, translatorFor } from "../i18n/index.js"

// Attaches the caller's language to every request, so any controller can
// respond in it without each one re-parsing the header.
//
//   req.lang -> "en" | "ta" | "hi" | "te"
//   req.t(key, vars) -> translated string
//
// Mounted before the routes in app.js, so it covers error responses from the
// error handler too. The client stamps Accept-Language on every fetch (see
// packages/shared/src/lib/api.js); `?lang=` is honoured as well because
// EventSource — which powers the chat stream and the live order feed — cannot
// set request headers at all, so an SSE connection has no other way to say
// what language it wants.
export function localeMiddleware(req, res, next) {
  const fromQuery = typeof req.query?.lang === "string" ? req.query.lang : null
  req.lang = resolveLanguage(fromQuery || req.headers["accept-language"])
  req.t = translatorFor(req.lang)

  // Tells caches (and any proxy in front of this in production) that the
  // response body genuinely varies by language — without it a CDN could serve
  // a Tamil error message to an English client.
  //
  // `res.vary()` and NOT `res.setHeader("Vary", ...)`: setHeader REPLACES the
  // header outright, and cors() has already set `Vary: Origin` by the time
  // this runs. Clobbering it left every response origin-dependent while
  // advertising that it wasn't — a shared cache in front of three allow-listed
  // frontends could then hand one origin's CORS headers to another. res.vary
  // appends and de-duplicates instead.
  //
  // The GridFS image routes opt out of this entirely (see the `noVary` calls
  // in the getImage handlers): those bytes are byte-identical in every
  // language, and a Vary on Accept-Language shatters one immutable image into
  // as many stored cache entries as there are distinct Accept-Language strings
  // — then misses all of them the moment the user switches language in-app.
  res.vary("Accept-Language")
  next()
}
