// The translation lookup itself — deliberately a plain function with no React
// in it, so it can be unit-tested, reused by the language-coverage script, and
// called from outside a component tree.
//
// Why hand-rolled instead of react-i18next: the whole feature set actually
// needed here is dotted-key lookup, {placeholder} interpolation, CLDR plurals
// and an English fallback. Intl.PluralRules — a browser built-in — already
// does the hard half correctly for ta/hi/te, so a dependency would buy an
// enormous API surface, a second config format and a bundle hit in exchange
// for about forty lines. See CLAUDE.md "Key architecture decisions".

import { DEFAULT_LANGUAGE } from "./languages.js"

// Walks a dotted path ("cart.empty.title") through a nested bundle. Returns
// undefined for a missing key OR for a path that lands on an object rather
// than a string — both are authoring mistakes and both must fall back, not
// render "[object Object]".
export function lookup(bundle, key) {
  if (!bundle || !key) return undefined
  let node = bundle
  for (const part of String(key).split(".")) {
    if (node === null || typeof node !== "object") return undefined
    node = node[part]
  }
  return typeof node === "string" ? node : undefined
}

// {name}-style placeholders. An unknown placeholder is left verbatim rather
// than blanked: "Hello {name}" showing through is a visible, findable bug,
// where "Hello " silently reads as finished copy.
export function interpolate(template, vars) {
  if (!vars || typeof template !== "string") return template
  return template.replace(/\{(\w+)\}/g, (match, name) => {
    const value = vars[name]
    return value === undefined || value === null ? match : String(value)
  })
}

// Intl.PluralRules gives the correct CLDR category per language — Hindi puts
// 0 in "one" ("0 ऑर्डर"), Tamil and Telugu put it in "other". Hardcoding an
// `n === 1` test would get Hindi wrong on exactly the empty-state strings
// that show up most.
const pluralRulesCache = new Map()

function getPluralRules(locale) {
  if (!pluralRulesCache.has(locale)) {
    try {
      pluralRulesCache.set(locale, new Intl.PluralRules(locale))
    } catch {
      pluralRulesCache.set(locale, new Intl.PluralRules("en"))
    }
  }
  return pluralRulesCache.get(locale)
}

// Resolution order for a key, most specific first:
//   1. active language, plural-suffixed  (orders.count_one)
//   2. active language, _other suffix    (orders.count_other)
//   3. active language, bare key         (orders.count)
//   4..6. the same three against English
//   7. the key itself, so a missing string is obvious on screen rather than
//      rendering as empty space nobody notices.
export function translate(bundles, lang, key, vars) {
  const locale = bundles[lang]?.__locale || lang || DEFAULT_LANGUAGE
  const candidates = []

  const hasCount = vars && typeof vars.count === "number"
  if (hasCount) {
    const category = getPluralRules(locale).select(vars.count)
    candidates.push(`${key}_${category}`, `${key}_other`)
  }
  candidates.push(key)

  for (const code of [lang, DEFAULT_LANGUAGE]) {
    const bundle = bundles[code]
    if (!bundle) continue
    for (const candidate of candidates) {
      const hit = lookup(bundle, candidate)
      if (hit !== undefined) return interpolate(hit, vars)
    }
  }

  // Dev-only shout. Silent in production so a single missing string can never
  // spam a real user's console mid-demo.
  if (typeof import.meta !== "undefined" && import.meta.env?.DEV) {
    console.warn(`[i18n] missing key "${key}" for language "${lang}"`)
  }
  return key
}

// Flattens a nested bundle to dotted keys — used by the coverage checker
// (npm run check-i18n) to diff each language against English.
export function flattenKeys(bundle, prefix = "", out = []) {
  for (const [key, value] of Object.entries(bundle || {})) {
    if (key.startsWith("__")) continue
    const path = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === "object") flattenKeys(value, path, out)
    else out.push(path)
  }
  return out
}
