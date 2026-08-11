#!/usr/bin/env node
// npm run check-i18n
//
// Diffs every language bundle against English and fails loudly on a gap.
// Four languages × several hundred keys is well past the point where "someone
// will notice" is a strategy — a missing key silently falls back to English
// (see packages/shared/src/i18n/engine.js), which is the correct runtime
// behaviour and exactly what makes the gap invisible until a judge or a user
// hits that one screen.
//
// Checks both halves of the i18n layer:
//   - the client bundles   packages/shared/src/i18n/locales/*.js
//   - the server strings   server/src/i18n/strings/*.js
// and separately reports the content glossaries' sizes, which have no fixed
// key set to diff against (they're an open vocabulary by design) but whose
// relative depth is worth seeing at a glance.
//
// Also catches the two failure modes a plain key diff misses:
//   - a "translation" that is byte-identical to the English (usually a
//     copy-paste that never got translated)
//   - a placeholder set that doesn't match English ({count} dropped in
//     translation renders a sentence with a hole in it)

import { readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, resolve } from "node:path"

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, "..")

const LANGUAGES = ["en", "ta", "hi", "te"]
const TARGETS = LANGUAGES.filter((l) => l !== "en")

function flatten(bundle, prefix = "", out = new Map()) {
  for (const [key, value] of Object.entries(bundle || {})) {
    if (key.startsWith("__")) continue
    const path = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === "object") flatten(value, path, out)
    else out.set(path, String(value))
  }
  return out
}

function placeholders(text) {
  return [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
}

// A pluralised key legitimately exists in one language and not another —
// Hindi's CLDR categories are not Tamil's — so `foo_one` missing while
// `foo_other` is present is not a gap. Compare on the stem.
function pluralStem(key) {
  return key.replace(/_(zero|one|two|few|many|other)$/, "")
}

async function loadBundles(dir, exportName) {
  const bundles = {}
  for (const lang of LANGUAGES) {
    const path = resolve(root, dir, `${lang}.js`)
    try {
      const module = await import(`file://${path}`)
      bundles[lang] = module[exportName ? exportName(lang) : lang]
      if (!bundles[lang]) throw new Error(`file exports no \`${lang}\``)
    } catch (err) {
      console.error(`  ✗ ${lang}: cannot load ${dir}/${lang}.js — ${err.message}`)
      bundles[lang] = null
    }
  }
  return bundles
}

function report(name, bundles) {
  const english = bundles.en ? flatten(bundles.en) : null
  if (!english) {
    console.log(`\n${name}: English bundle failed to load — cannot diff.`)
    return 1
  }

  const englishStems = new Set([...english.keys()].map(pluralStem))
  console.log(`\n${name} — ${english.size} keys in English`)
  let problems = 0

  for (const lang of TARGETS) {
    const bundle = bundles[lang]
    if (!bundle) {
      problems += 1
      continue
    }
    const flat = flatten(bundle)
    const stems = new Set([...flat.keys()].map(pluralStem))

    const missing = [...englishStems].filter((stem) => !stems.has(stem))
    const extra = [...stems].filter((stem) => !englishStems.has(stem))
    const untranslated = [...flat.entries()].filter(([key, value]) => english.get(key) === value && value.length > 2)
    const brokenVars = [...flat.entries()].filter(([key, value]) => {
      const source = english.get(key)
      if (source === undefined) return false
      return placeholders(source).join(",") !== placeholders(value).join(",")
    })

    const ok = !missing.length && !extra.length && !brokenVars.length
    console.log(
      `  ${ok ? "✓" : "✗"} ${lang}: ${flat.size} keys` +
        `  missing ${missing.length}` +
        `  extra ${extra.length}` +
        `  same-as-english ${untranslated.length}` +
        `  placeholder-mismatch ${brokenVars.length}`
    )

    const show = (label, list, format = (x) => x) => {
      if (!list.length) return
      console.log(`      ${label}: ${list.slice(0, 12).map(format).join(", ")}${list.length > 12 ? ` … +${list.length - 12}` : ""}`)
    }
    show("missing", missing)
    show("extra (not in English)", extra)
    show("placeholder mismatch", brokenVars, ([key]) => key)
    // Identical-to-English is a warning, not a failure: proper nouns, "OK"
    // and units legitimately survive translation unchanged.
    show("identical to English (check these)", untranslated, ([key]) => key)

    if (!ok) problems += 1
  }
  return problems
}

async function reportGlossaries() {
  console.log(`\nContent glossaries (server/src/i18n/glossary) — open vocabulary, no fixed key set`)
  let problems = 0
  for (const lang of TARGETS) {
    try {
      const module = await import(`file://${resolve(root, "server/src/i18n/glossary", `${lang}.js`)}`)
      const glossary = module[lang]
      const entries = Object.entries(glossary)
      // A value still in Latin script is a no-op substitution that also
      // pollutes the reverse index used to rewrite search queries.
      const latinValues = entries.filter(([, value]) => /^[\x00-\x7F]+$/.test(value))
      const multiWord = entries.filter(([key]) => key.includes(" "))
      console.log(
        `  ${latinValues.length ? "!" : "✓"} ${lang}: ${entries.length} entries` +
          `  (${multiWord.length} multi-word phrases, ${latinValues.length} untranslated Latin values)`
      )
      if (latinValues.length) {
        console.log(`      untranslated: ${latinValues.slice(0, 10).map(([k]) => k).join(", ")}`)
        problems += 1
      }
    } catch (err) {
      console.error(`  ✗ ${lang}: ${err.message}`)
      problems += 1
    }
  }
  return problems
}

const clientProblems = report("Client UI (packages/shared/src/i18n/locales)", await loadBundles("packages/shared/src/i18n/locales"))
const serverProblems = report("Server strings (server/src/i18n/strings)", await loadBundles("server/src/i18n/strings"))
const glossaryProblems = await reportGlossaries()

const total = clientProblems + serverProblems + glossaryProblems
console.log(total === 0 ? "\nAll languages complete.\n" : `\n${total} language bundle(s) need attention.\n`)
process.exit(total === 0 ? 0 : 1)
