// Single import surface for the whole i18n layer, so a page only ever needs
// one line: `import { useT } from "@shared/i18n/index.js"`.
//
// Explicit `.js` on the path because these apps resolve @shared straight at
// source through Vite's `resolve.alias` (see CLAUDE.md "Multi-app
// architecture") rather than through a package `exports` map, so extensionless
// directory imports aren't resolved for us.

export { I18nProvider, useI18n, useT } from "./I18nContext.jsx"
export { TransText } from "./TransText.jsx"
export { LanguageSwitcher, LanguageChoiceGrid } from "./LanguageSwitcher.jsx"
export { LanguagePicker, LanguageGate, useNeedsLanguagePicker } from "./LanguagePicker.jsx"
export { useContentTranslation, localizedField, localizedVariantLabel, localizedOrderItem } from "./content.js"
export { useEnumLabel, enumSlug, ENUM_NAMESPACES } from "./enums.js"
export {
  LANGUAGES,
  LANGUAGE_CODES,
  DEFAULT_LANGUAGE,
  TRANSLATION_TARGETS,
  LANGUAGE_STORAGE_KEY,
  getLanguage,
  isSupportedLanguage,
} from "./languages.js"
export { translate, lookup, interpolate, flattenKeys } from "./engine.js"
