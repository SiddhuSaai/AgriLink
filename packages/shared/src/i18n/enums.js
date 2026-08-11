import { useCallback } from "react"
import { useI18n } from "./I18nContext.jsx"

// ---------------------------------------------------------------------------
// Closed vocabularies — irrigation method, order status, certification, Indian
// states. These are NOT run through the content-translation glossary that
// handles farmer-typed prose, and shouldn't be: their value set is fixed and
// known at build time, so each one gets a real hand-written translation in the
// locale files instead of a machine-substituted one. "Pesticide-free" has
// exactly one correct Tamil rendering and it belongs in ta.js.
//
// The stored value stays English in the database either way — it's a schema
// enum the server validates against (server/src/models/Product.js), so
// translating it at rest would break every query and every existing document.
// Translation happens purely at render time.
// ---------------------------------------------------------------------------

// "Flood/Furrow" -> "flood_furrow", "Organic (NPOP)" -> "organic_npop",
// "FPO / FPC" -> "fpo_fpc". Slugs rather than raw values because a dotted-path
// lookup can't carry a "." or "/" inside a key segment.
export function enumSlug(value) {
  return String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
}

// Namespaces in the locale files. Each maps a slug to a translated label.
export const ENUM_NAMESPACES = {
  irrigation: "enum.irrigation",
  fertilizer: "enum.fertilizer",
  pesticide: "enum.pesticide",
  certification: "enum.certification",
  orderStatus: "enum.orderStatus",
  productStatus: "enum.productStatus",
  offerStatus: "enum.offerStatus",
  state: "enum.state",
  sort: "enum.sort",
  searchMode: "enum.searchMode",
  docStatus: "enum.docStatus",
}

// Returns the translated label for a closed-vocabulary value, falling back to
// the raw English value when a slug has no entry — a category of miss that can
// only happen if someone adds an enum member to the server model without
// adding the four strings, and the raw value is a far more useful thing to see
// on screen than the key path.
export function useEnumLabel() {
  const { t } = useI18n()

  return useCallback(
    (namespace, value) => {
      if (value === undefined || value === null || value === "") return ""
      const ns = ENUM_NAMESPACES[namespace] || namespace
      const key = `${ns}.${enumSlug(value)}`
      const label = t(key)
      // translate() returns the key itself when nothing matched.
      return label === key ? String(value) : label
    },
    [t]
  )
}
