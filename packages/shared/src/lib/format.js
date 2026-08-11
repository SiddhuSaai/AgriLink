// Locale-aware formatting. Every price, count and date in all three apps goes
// through here rather than through a template literal, because "₹" + number
// is wrong in more ways than it looks: Indian English groups digits as
// 1,23,456 (lakh/crore), not 123,456, and Tamil/Telugu/Hindi each order and
// punctuate dates differently. Intl does all of it correctly for free — the
// only job left is to call it with the active locale instead of the browser's.

import { DEFAULT_LANGUAGE, getLanguage } from "../i18n/languages.js"

function localeFor(lang) {
  return getLanguage(lang || DEFAULT_LANGUAGE).locale
}

const cache = new Map()

function formatter(kind, locale, options) {
  const key = `${kind}:${locale}:${JSON.stringify(options)}`
  if (!cache.has(key)) {
    const Ctor = kind === "date" ? Intl.DateTimeFormat : Intl.NumberFormat
    try {
      cache.set(key, new Ctor(locale, options))
    } catch {
      cache.set(key, new Ctor("en-IN", options))
    }
  }
  return cache.get(key)
}

// Prices are whole rupees throughout this marketplace (no paise anywhere in
// the data model), so maximumFractionDigits: 0 — "₹50" not "₹50.00". The
// currency symbol comes from Intl, so a Tamil locale renders the ₹ on the
// correct side without a per-language template.
export function formatCurrency(amount, lang) {
  const value = Number(amount)
  if (!Number.isFinite(value)) return ""
  return formatter("number", localeFor(lang), {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(value)
}

// For the handful of places that need the digits without the symbol (an input
// field's value, a "₹{min} – ₹{max}" range built from a translated template).
export function formatNumber(value, lang, options) {
  const n = Number(value)
  if (!Number.isFinite(n)) return ""
  return formatter("number", localeFor(lang), options).format(n)
}

export function formatDate(value, lang, options = { day: "numeric", month: "short", year: "numeric" }) {
  if (!value) return ""
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return formatter("date", localeFor(lang), options).format(date)
}

export function formatDateTime(value, lang) {
  return formatDate(value, lang, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
}

// Relative time ("3 days ago") via Intl.RelativeTimeFormat, which is where the
// grammar actually lives — Hindi and Tamil don't build this by gluing a
// translated "ago" onto a number, and a hand-rolled version reads as broken
// to a native speaker even when every individual word is right.
const RELATIVE_UNITS = [
  ["year", 365 * 24 * 60 * 60 * 1000],
  ["month", 30 * 24 * 60 * 60 * 1000],
  ["day", 24 * 60 * 60 * 1000],
  ["hour", 60 * 60 * 1000],
  ["minute", 60 * 1000],
]

export function formatRelativeTime(value, lang) {
  if (!value) return ""
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""

  const locale = localeFor(lang)
  const diff = date.getTime() - Date.now()
  let rtf
  try {
    rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
  } catch {
    rtf = new Intl.RelativeTimeFormat("en-IN", { numeric: "auto" })
  }

  for (const [unit, ms] of RELATIVE_UNITS) {
    if (Math.abs(diff) >= ms) return rtf.format(Math.round(diff / ms), unit)
  }
  return rtf.format(Math.round(diff / 1000), "second")
}

// Phone numbers stay in Latin digits in every language — a +91 number is an
// identifier the user types on a numeric keypad and reads back off an SMS,
// not a quantity, so localising its digits to Tamil numerals would make it
// unmatchable against what their phone shows them.
export function formatPhone(phone) {
  if (!phone) return ""
  const digits = String(phone).replace("+91", "")
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
}
