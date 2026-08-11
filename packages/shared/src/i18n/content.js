import { useCallback } from "react"
import { DEFAULT_LANGUAGE } from "./languages.js"
import { useI18n } from "./I18nContext.jsx"

// ---------------------------------------------------------------------------
// User-GENERATED content, as opposed to UI chrome.
//
// A farmer types "Fresh Nattu Tomatoes — 1 kg" into the seller form in
// English. A buyer in Madurai has the app set to Tamil. Translating the
// buttons around that listing but leaving the listing itself in English would
// miss the entire point of this feature, so every document that carries
// farmer- or admin-authored prose also carries an `i18n` sub-document written
// at save time by server/src/lib/translate.js.
//
// Shape on the document (see server/src/models/Product.js):
//   { title, description, i18n: { ta: { title, description }, hi: {...}, te: {...} } }
//
// The whole sub-document is sent to the client rather than the server picking
// one language off Accept-Language, for two reasons: switching language then
// re-renders instantly with no refetch and no loading flash, and the shared
// client-side caches (useCategories, useBanners) stay language-agnostic
// instead of needing to be keyed by, and invalidated on, the active language.
// ---------------------------------------------------------------------------

// Falls back to the source English field whenever a translation is absent —
// which happens legitimately, not just on error: a listing created before
// this feature existed, a proper noun the glossary left alone, or a
// translation the seller deliberately blanked. Showing the English is always
// better than showing nothing.
export function localizedField(doc, field, lang) {
  if (!doc) return ""
  const source = doc[field] ?? ""
  if (!lang || lang === DEFAULT_LANGUAGE) return source
  const translated = doc.i18n?.[lang]?.[field]
  return translated || source
}

// Variant pack labels ("1 kg", "Crate of 12") live on the variant subdocument
// and carry their own i18n, so the same accessor works one level down.
export function localizedVariantLabel(variant, lang) {
  if (!variant) return ""
  if (!lang || lang === DEFAULT_LANGUAGE) return variant.label ?? ""
  return variant.labelI18n?.[lang] || variant.label || ""
}

// Order line items snapshot their title at order time (a later product edit
// must never rewrite a past invoice — see CLAUDE.md), so they snapshot the
// translations alongside it rather than re-deriving them from the live product.
export function localizedOrderItem(item, lang) {
  if (!item) return { title: "", variantLabel: "" }
  if (!lang || lang === DEFAULT_LANGUAGE) return { title: item.title ?? "", variantLabel: item.variantLabel ?? "" }
  return {
    title: item.titleI18n?.[lang] || item.title || "",
    variantLabel: item.variantLabelI18n?.[lang] || item.variantLabel || "",
  }
}

// Bound to the active language so callers read as `tc(product, "title")`
// rather than threading `lang` through every call site.
export function useContentTranslation() {
  const { lang } = useI18n()

  const tc = useCallback((doc, field) => localizedField(doc, field, lang), [lang])
  const tcVariant = useCallback((variant) => localizedVariantLabel(variant, lang), [lang])
  const tcOrderItem = useCallback((item) => localizedOrderItem(item, lang), [lang])

  return { tc, tcVariant, tcOrderItem, lang }
}
