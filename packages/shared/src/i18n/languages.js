// The four languages AgriLink ships. Chosen for the target demographic:
// tier-2/tier-3 buyers and smallholder farmers across Tamil Nadu, Telangana/
// Andhra Pradesh and the Hindi belt, most of whom do not read English
// comfortably. English stays as the source language (it's what sellers and
// admins type into the forms) and as the fallback for any key a translation
// is missing.
//
// `locale` is a real BCP-47 tag, used verbatim for Intl.NumberFormat /
// Intl.DateTimeFormat / Intl.PluralRules — all four are -IN so currency,
// digit grouping (the Indian 1,23,456 lakh/crore system) and date order come
// out right without a single hand-written formatter.
//
// `script` drives the font stack in index.css: Geist Sans has no Indic
// glyphs, so anything non-Latin has to fall through to a system Indic face.
export const LANGUAGES = [
  { code: "en", locale: "en-IN", script: "latin", label: "English", nativeLabel: "English", sample: "Aa" },
  { code: "ta", locale: "ta-IN", script: "tamil", label: "Tamil", nativeLabel: "தமிழ்", sample: "அ" },
  { code: "hi", locale: "hi-IN", script: "devanagari", label: "Hindi", nativeLabel: "हिन्दी", sample: "अ" },
  { code: "te", locale: "te-IN", script: "telugu", label: "Telugu", nativeLabel: "తెలుగు", sample: "అ" },
]

export const DEFAULT_LANGUAGE = "en"

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code)

// The three languages content gets machine-translated INTO on write (English
// is the source, so it's never a target). Imported by the server's translate
// pipeline and by any client code that has to iterate translation targets.
export const TRANSLATION_TARGETS = LANGUAGE_CODES.filter((c) => c !== DEFAULT_LANGUAGE)

// Same key the server reads off the `Accept-Language` header, and the same
// one api.js stamps on every request — one string, one source of truth.
export const LANGUAGE_STORAGE_KEY = "agrilink.lang"

export function getLanguage(code) {
  return LANGUAGES.find((l) => l.code === code) || LANGUAGES[0]
}

export function isSupportedLanguage(code) {
  return LANGUAGE_CODES.includes(code)
}

// Best-effort pick from the browser's own preference list, used only when the
// visitor has never chosen explicitly. navigator.languages entries look like
// "ta-IN" / "ta" / "en-GB", so match on the primary subtag.
export function detectBrowserLanguage(navigatorLanguages = []) {
  for (const tag of navigatorLanguages) {
    const primary = String(tag).toLowerCase().split("-")[0]
    if (isSupportedLanguage(primary)) return primary
  }
  return DEFAULT_LANGUAGE
}
