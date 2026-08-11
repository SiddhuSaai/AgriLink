import { ta as taGlossary } from "./glossary/ta.js"
import { hi as hiGlossary } from "./glossary/hi.js"
import { te as teGlossary } from "./glossary/te.js"
import { en as enStrings } from "./strings/en.js"
import { ta as taStrings } from "./strings/ta.js"
import { hi as hiStrings } from "./strings/hi.js"
import { te as teStrings } from "./strings/te.js"

// The server has two distinct translation jobs and they must not be confused:
//
//   GLOSSARIES  — English -> Tamil/Hindi/Telugu word and phrase substitution
//                 for CONTENT the farmer or admin typed (product titles,
//                 descriptions, pack labels, category names). Used by
//                 lib/translate.js. Open vocabulary, best-effort, reports its
//                 own coverage.
//
//   STRINGS     — hand-written translations of prose the SERVER itself
//                 composes: validation errors, auth messages, the Fair Price
//                 Negotiator's reasoning. Closed vocabulary, exact, and it
//                 lives here rather than in the client's locale files because
//                 these strings interpolate live numbers computed server-side
//                 (a category average, a stock count) that the client never
//                 sees separately from the sentence.
//
// Mirrors packages/shared/src/i18n on the client — same four language codes,
// same English-as-fallback rule, deliberately the same dotted-key convention
// so a string can be moved between the two without being rewritten.

export const DEFAULT_LANGUAGE = "en"
export const LANGUAGE_CODES = ["en", "ta", "hi", "te"]
export const TRANSLATION_TARGETS = LANGUAGE_CODES.filter((code) => code !== DEFAULT_LANGUAGE)

export const GLOSSARIES = { ta: taGlossary, hi: hiGlossary, te: teGlossary }

const STRINGS = { en: enStrings, ta: taStrings, hi: hiStrings, te: teStrings }

// Accept-Language can be anything from "ta" to "ta-IN,ta;q=0.9,en-US;q=0.8".
// Only the primary subtag of each entry matters here, in the client's own
// stated preference order, and anything unsupported falls through to English
// rather than 400ing — a header is not a place to be strict.
export function resolveLanguage(header) {
  if (!header) return DEFAULT_LANGUAGE
  for (const part of String(header).split(",")) {
    const tag = part.split(";")[0].trim().toLowerCase().split("-")[0]
    if (LANGUAGE_CODES.includes(tag)) return tag
  }
  return DEFAULT_LANGUAGE
}

function lookup(bundle, key) {
  let node = bundle
  for (const part of String(key).split(".")) {
    if (node === null || typeof node !== "object") return undefined
    node = node[part]
  }
  return typeof node === "string" ? node : undefined
}

function interpolate(template, vars) {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name) => {
    const value = vars[name]
    return value === undefined || value === null ? match : String(value)
  })
}

// Same fallback ladder as the client engine: requested language, then English,
// then the key itself so a missing string is visible rather than blank.
export function t(lang, key, vars) {
  for (const code of [lang, DEFAULT_LANGUAGE]) {
    const hit = lookup(STRINGS[code], key)
    if (hit !== undefined) return interpolate(hit, vars)
  }
  return key
}

// Bound form handed to controllers as `req.t` by middleware/locale.js.
export function translatorFor(lang) {
  return (key, vars) => t(lang, key, vars)
}
