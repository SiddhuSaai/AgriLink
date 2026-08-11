import { GLOSSARIES, TRANSLATION_TARGETS } from "../i18n/index.js"

// ---------------------------------------------------------------------------
// Content translation for farmer- and admin-authored text.
//
// The problem this solves: a farmer in Erode types "Fresh nattu tomatoes,
// pesticide free, harvested this morning" into the seller form in English,
// because English is what the form and the keyboard give them. A buyer with
// the app in Tamil then has every button around that listing translated and
// the listing itself — the only part that says what is actually for sale —
// still in English.
//
// How it works: a curated agriculture/marketplace glossary per language
// (server/src/i18n/glossary/*.js), applied longest-phrase-first over the
// source text. Deterministic, instant, offline, and it costs nothing per
// listing — which is the same reasoning that made the Fair Price Negotiator a
// MongoDB aggregation instead of a model call, and the LLM path a local
// composer (CLAUDE.md constraints #7 and #9). There is no external
// translation API here and there is not meant to be one.
//
// What it deliberately does NOT do: invent a translation for a word it does
// not know. Unmatched tokens — brand names, varietals like "Alphonso", a
// farm's own name — pass through in Latin script, which is both the honest
// outcome and the normal, readable one: Indian shopping apps code-mix like
// this constantly. `coverage` reports what fraction of the words were
// actually matched, so the seller form can say so out loud rather than
// implying a clean translation happened.
//
// Is a glossary in source "hardcoded data" under CLAUDE.md rule 10? No — that
// rule is about seed/demo *platform* data (products, users, KB articles).
// This is i18n resource data, the same category as the locale files in
// packages/shared/src/i18n/locales, and it has to be in source for the same
// reason those do.
// ---------------------------------------------------------------------------

// Words per phrase to attempt before falling back to shorter matches. Derived
// from the glossaries themselves so adding "black eyed peas" (3 words) starts
// matching without anyone remembering to bump a constant.
const MAX_PHRASE_WORDS = Math.min(
  6,
  Object.values(GLOSSARIES).reduce((max, glossary) => {
    for (const key of Object.keys(glossary)) {
      const words = key.split(" ").length
      if (words > max) max = words
    }
    return max
  }, 1)
)

// Splits into alternating word / non-word runs, keeping BOTH so the original
// punctuation, line breaks and spacing survive reassembly untouched. \p{L}
// covers Tamil/Devanagari/Telugu letters too, which is what lets the same
// tokenizer drive the reverse (query normalisation) direction.
function tokenize(text) {
  return String(text).match(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu) || []
}

function isWord(token) {
  return /^[\p{L}\p{N}]+$/u.test(token)
}

// Very light morphology, applied only after an exact miss. English plurals are
// the one inflection that shows up constantly in listing titles ("Tomatoes",
// "Bananas", "Mangoes") and the glossaries would otherwise need every entry
// twice. Anything more ambitious than this starts producing wrong stems.
function singularize(word) {
  const lower = word.toLowerCase()
  if (lower.length > 4 && lower.endsWith("ies")) return `${lower.slice(0, -3)}y`
  if (lower.length > 4 && (lower.endsWith("ses") || lower.endsWith("hes") || lower.endsWith("xes"))) return lower.slice(0, -2)
  if (lower.length > 3 && lower.endsWith("es")) return lower.slice(0, -2)
  if (lower.length > 3 && lower.endsWith("s") && !lower.endsWith("ss")) return lower.slice(0, -1)
  return lower
}

function glossaryLookup(glossary, phrase) {
  const direct = glossary[phrase]
  if (direct) return direct
  // Only single words get the plural fallback — "tomatoes soup" should not
  // silently resolve through "tomato soup".
  if (!phrase.includes(" ")) {
    const singular = singularize(phrase)
    if (singular !== phrase && glossary[singular]) return glossary[singular]
  }
  return undefined
}

// Returns { text, coverage } where coverage is matched-words / total-words in
// [0,1]. Greedy longest-match, left to right: with both "green chilli" and
// "chilli" in the glossary, "green chilli" wins, which is the difference
// between "பச்சை மிளகாய்" and a literal "green" + "மிளகாய்".
export function translateWithCoverage(text, lang) {
  if (!text || lang === "en" || !GLOSSARIES[lang]) return { text: text || "", coverage: 1 }

  const glossary = GLOSSARIES[lang]
  const tokens = tokenize(text)

  // Positions of the word tokens, so phrase matching can walk words while the
  // separators between them stay addressable for reassembly.
  const wordSlots = []
  tokens.forEach((token, index) => {
    if (isWord(token)) wordSlots.push(index)
  })

  const out = []
  let totalWords = 0
  let matchedWords = 0
  let cursor = 0 // index into `tokens`
  let slot = 0 // index into `wordSlots`

  while (cursor < tokens.length) {
    if (!isWord(tokens[cursor])) {
      out.push(tokens[cursor])
      cursor += 1
      continue
    }

    totalWords += 1
    let matched = false

    // Longest first. A phrase only matches when its words are separated by
    // plain whitespace — "carrot, beans" must not match a "carrot beans"
    // entry across the comma.
    for (let span = Math.min(MAX_PHRASE_WORDS, wordSlots.length - slot); span >= 1 && !matched; span -= 1) {
      const lastSlot = slot + span - 1
      const endToken = wordSlots[lastSlot]

      let separatorsOk = true
      for (let i = slot; i < lastSlot; i += 1) {
        const between = tokens.slice(wordSlots[i] + 1, wordSlots[i + 1]).join("")
        if (!/^\s+$/.test(between)) {
          separatorsOk = false
          break
        }
      }
      if (!separatorsOk) continue

      const phrase = wordSlots
        .slice(slot, lastSlot + 1)
        .map((index) => tokens[index].toLowerCase())
        .join(" ")

      const hit = glossaryLookup(glossary, phrase)
      if (hit) {
        out.push(hit)
        matchedWords += span
        // Every word after the first in a matched phrase was already counted
        // as consumed but not as encountered — keep the ratio honest.
        totalWords += span - 1
        cursor = endToken + 1
        slot = lastSlot + 1
        matched = true
      }
    }

    if (!matched) {
      out.push(tokens[cursor])
      cursor += 1
      slot += 1
    }
  }

  return { text: out.join(""), coverage: totalWords === 0 ? 1 : matchedWords / totalWords }
}

export function translateText(text, lang) {
  return translateWithCoverage(text, lang).text
}

// Translates a flat {field: string} bag into every target language at once,
// producing exactly the `i18n` sub-document shape the models store:
//   { ta: { title, description }, hi: {...}, te: {...} }
//
// Empty/absent fields are skipped rather than stored as "" — an empty string
// in the sub-document would beat the English fallback in localizedField() and
// render as blank on the buyer's screen.
export function translateFields(fields, targets = TRANSLATION_TARGETS) {
  const result = {}
  for (const lang of targets) {
    const bag = {}
    for (const [field, value] of Object.entries(fields)) {
      if (typeof value !== "string" || !value.trim()) continue
      bag[field] = translateText(value, lang)
    }
    if (Object.keys(bag).length) result[lang] = bag
  }
  return result
}

// Average coverage across the fields that matter for a "how much of this
// actually got translated" indicator in the seller form. Reported per
// language because Tamil and Telugu glossaries genuinely differ in depth.
export function translationCoverage(fields, targets = TRANSLATION_TARGETS) {
  const report = {}
  for (const lang of targets) {
    const scores = Object.values(fields)
      .filter((value) => typeof value === "string" && value.trim())
      .map((value) => translateWithCoverage(value, lang).coverage)
    report[lang] = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 1
  }
  return report
}

// Lifts one field out of a document's `i18n` bag into the flat
// { ta, hi, te } shape that snapshot fields store (Order.items[].titleI18n,
// Offer.productTitleI18n). Shared by orders and offers because both freeze a
// product's name at transaction time and must freeze its translations with it.
//
// Returns undefined rather than {} when there's nothing to copy: an empty
// object would still be persisted, and localizedOrderItem() on the client
// would then have to tell "translated to nothing" apart from "never
// translated" to know whether to fall back to the English title.
//
// Tolerates a Mongoose subdocument as well as a plain object — `i18n` reaches
// this from a live document in one caller and from a .lean() result in
// another, and those are not the same type.
export function snapshotI18n(i18n, field) {
  if (!i18n) return undefined
  const source = typeof i18n.toObject === "function" ? i18n.toObject() : i18n
  const bag = {}
  for (const lang of TRANSLATION_TARGETS) {
    const value = source[lang]?.[field]
    if (value) bag[lang] = value
  }
  return Object.keys(bag).length ? bag : undefined
}

// Same normalisation for an already-flat { ta, hi, te } value (a variant's
// labelI18n, an offer's snapshot being copied onto an order line).
export function plainI18n(value) {
  if (!value) return undefined
  const source = typeof value.toObject === "function" ? value.toObject() : value
  const bag = {}
  for (const lang of TRANSLATION_TARGETS) {
    if (source[lang]) bag[lang] = source[lang]
  }
  return Object.keys(bag).length ? bag : undefined
}

// ---------------------------------------------------------------------------
// Reverse direction: a buyer with the app in Tamil types "தக்காளி" into
// search. Product documents are indexed in English (that's what the farmer
// typed, and what the embedding model was trained on), so the query is
// rewritten to carry its English equivalents before it reaches Atlas Search
// or the embedding — see lib/productSearch.js.
//
// The original terms are KEPT alongside the English rather than replaced: the
// i18n.* paths are mapped into product_text_index too, so a Tamil query still
// gets a genuine keyword hit on the translated title, and dropping it would
// throw that away.
// ---------------------------------------------------------------------------
let reverseIndex = null

function buildReverseIndex() {
  const index = new Map()
  for (const [lang, glossary] of Object.entries(GLOSSARIES)) {
    for (const [english, translated] of Object.entries(glossary)) {
      const key = String(translated).toLowerCase().trim()
      if (!key) continue
      // First writer wins, and glossaries are iterated in a fixed order, so
      // this is deterministic. Where two English terms share one translation
      // the shorter (more general) one is the better search expansion.
      const existing = index.get(key)
      if (!existing || english.length < existing.english.length) index.set(key, { english, lang })
    }
  }
  return index
}

export function normalizeQuery(query) {
  if (!query || !query.trim()) return { query: query || "", expanded: query || "", translatedTerms: [] }
  if (!reverseIndex) reverseIndex = buildReverseIndex()

  const tokens = tokenize(query)
  const words = tokens.filter(isWord)
  const translatedTerms = []

  // Multi-word Indic phrases matter as much as they do in the forward
  // direction ("பச்சை மிளகாய்"), so this is the same greedy longest-match,
  // just against the reverse map.
  const wordSlots = []
  tokens.forEach((token, index) => {
    if (isWord(token)) wordSlots.push(index)
  })

  let slot = 0
  while (slot < wordSlots.length) {
    let matched = false
    for (let span = Math.min(MAX_PHRASE_WORDS, wordSlots.length - slot); span >= 1 && !matched; span -= 1) {
      const phrase = wordSlots
        .slice(slot, slot + span)
        .map((index) => tokens[index].toLowerCase())
        .join(" ")
      const hit = reverseIndex.get(phrase)
      if (hit) {
        translatedTerms.push(hit.english)
        slot += span
        matched = true
      }
    }
    if (!matched) slot += 1
  }

  const expanded = translatedTerms.length ? `${query.trim()} ${translatedTerms.join(" ")}` : query.trim()
  return { query: query.trim(), expanded, translatedTerms, words: words.length }
}
