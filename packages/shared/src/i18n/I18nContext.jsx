import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  detectBrowserLanguage,
  getLanguage,
  isSupportedLanguage,
} from "./languages.js"
import { translate } from "./engine.js"
import { setApiLanguage } from "../lib/api.js"
import { clearCache } from "../lib/queryCache.js"
import { en } from "./locales/en.js"
import { ta } from "./locales/ta.js"
import { hi } from "./locales/hi.js"
import { te } from "./locales/te.js"

// All four bundles are statically imported, not lazily fetched per language.
// They're plain string maps — the three translations together add well under
// 100KB to a chunk that's already pulling in framer-motion and recharts — and
// a dynamic import would mean the very first paint after a language switch
// renders English and then snaps, which is exactly the jarring thing a user
// who can't read English is least equipped to sit through.
const BUNDLES = { en, ta, hi, te }

const I18nContext = createContext(null)

// Read synchronously at module scope so the first render is already in the
// right language — a useEffect-based restore would flash English first.
function initialLanguage() {
  if (typeof window === "undefined") return DEFAULT_LANGUAGE
  const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
  if (isSupportedLanguage(stored)) return stored
  return detectBrowserLanguage(window.navigator?.languages || [window.navigator?.language].filter(Boolean))
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLanguage)
  // Seeded with the initial language so the first run of the effect below is
  // not treated as a switch — on mount nothing has changed and the cache is
  // empty anyway, and purging there would throw away AuthContext's in-flight
  // /auth/me for no reason.
  const previousLang = useRef(lang)

  const language = getLanguage(lang)

  useEffect(() => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang)

    // `lang` on <html> is what a screen reader uses to pick a voice and what
    // the browser uses for hyphenation/quotes — wrong here means a Tamil page
    // read aloud with English phonetics.
    document.documentElement.lang = language.locale
    // Separate hook for the CSS font stack: Geist Sans has no Tamil/Telugu/
    // Devanagari glyphs, so index.css keys an Indic-capable system font
    // fallback off this attribute. See "Indic script support" in index.css.
    document.documentElement.setAttribute("data-script", language.script)

    // Every subsequent API call carries Accept-Language, so server-generated
    // prose (validation errors, Fair Price reasoning) comes back translated.
    setApiLanguage(lang)

    // ...which makes every cached response language-specific. A Fair Price
    // explanation or a localised enum label fetched in English is simply wrong
    // once the user switches to Tamil, and the query cache has no way to know
    // that from the key. Purging is the honest fix: switching language is a
    // rare, deliberate act where refetching is expected, whereas keying every
    // entry by language would quietly double the cache and still leave the
    // already-rendered page in the old language.
    if (previousLang.current !== lang) {
      previousLang.current = lang
      clearCache()
    }
  }, [lang, language.locale, language.script])

  const setLang = useCallback((next) => {
    if (isSupportedLanguage(next)) setLangState(next)
  }, [])

  // `t` is memoised on `lang` alone, so it's referentially stable across
  // re-renders — safe to list in a useEffect/useCallback dependency array
  // without causing a loop, which callers absolutely will do.
  const t = useCallback((key, vars) => translate(BUNDLES, lang, key, vars), [lang])

  const value = useMemo(
    () => ({ t, lang, setLang, locale: language.locale, language, languages: LANGUAGES }),
    [t, lang, setLang, language]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error("useI18n must be used within I18nProvider")
  return ctx
}

// Convenience for the overwhelmingly common case — a component that only
// needs the lookup function and nothing else. Still returns lang/locale
// alongside it, because a component that formats a price or a date needs the
// locale in the same breath as the label next to it.
export function useT() {
  const { t, lang, locale } = useI18n()
  return { t, lang, locale }
}
