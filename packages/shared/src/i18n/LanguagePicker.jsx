import { useState } from "react"
import { motion } from "framer-motion"
import { Languages } from "lucide-react"
import { useI18n } from "./I18nContext.jsx"
import { LANGUAGE_STORAGE_KEY } from "./languages.js"

const SEEN_KEY = "agrilink.langPicked"

// First-run language chooser. Shown once, before anything else, to a visitor
// who has never picked a language — which for the target user (a first-time
// buyer in a tier-2/tier-3 town who does not read English) is the single most
// important screen in the app: everything after it is unreadable if this
// choice is wrong, and a small globe icon in a header they can't parse is not
// a reliable way to find it.
//
// Deliberately NOT a blocking modal on every visit: the choice is persisted,
// and the header/drawer switcher stays available forever after. Rendering it
// again would be a nag, not an aid.
//
// Every option is written in its own script only — see LanguageSwitcher.jsx.
export function useNeedsLanguagePicker() {
  const [needed, setNeeded] = useState(() => {
    if (typeof window === "undefined") return false
    // Already picked explicitly (either through this screen or the switcher),
    // so there's nothing to ask.
    if (window.localStorage.getItem(SEEN_KEY)) return false
    return !window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
  })

  const dismiss = () => {
    window.localStorage.setItem(SEEN_KEY, "1")
    setNeeded(false)
  }

  return { needed, dismiss }
}

export function LanguagePicker({ onDone }) {
  const { lang, setLang, languages, t } = useI18n()

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-[var(--color-bg-primary)] px-5 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--color-brand-500)] text-[var(--color-on-brand)]">
            <Languages size={26} />
          </span>
          {/* Bilingual heading on purpose: the visitor has not chosen a
              language yet, so this screen cannot assume one. English plus the
              same line in all three scripts means everyone finds their footing
              somewhere on it. */}
          <h1 className="text-xl font-semibold text-[var(--color-text-primary)]">Choose your language</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            மொழியைத் தேர்ந்தெடுக்கவும் · अपनी भाषा चुनें · మీ భాషను ఎంచుకోండి
          </p>
        </div>

        <div className="flex flex-col gap-2">
          {languages.map((option) => (
            <button
              key={option.code}
              type="button"
              onClick={() => setLang(option.code)}
              className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                option.code === lang
                  ? "border-[var(--color-brand-500)] bg-[var(--color-brand-500)]/10"
                  : "border-[var(--color-border)] bg-[var(--color-bg-card)] hover:border-[var(--color-border-hover)]"
              }`}
            >
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg font-semibold ${
                  option.code === lang
                    ? "bg-[var(--color-brand-500)] text-[var(--color-on-brand)]"
                    : "bg-[var(--overlay-8)] text-[var(--color-text-secondary)]"
                }`}
              >
                {option.sample}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold text-[var(--color-text-primary)]">{option.nativeLabel}</span>
                <span className="block text-xs text-[var(--color-text-muted)]">{option.label}</span>
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onDone}
          className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl bg-[var(--color-brand-500)] text-base font-medium text-[var(--color-on-brand)] transition-colors hover:bg-[var(--color-brand-400)]"
        >
          {t("language.continue")}
        </button>
        <p className="mt-3 text-center text-xs text-[var(--color-text-muted)]">{t("language.changeLater")}</p>
      </motion.div>
    </div>
  )
}

// Drop-in wrapper for an app root: renders the picker on a first visit and the
// app itself otherwise. Keeps main.jsx from having to hold this state.
export function LanguageGate({ children }) {
  const { needed, dismiss } = useNeedsLanguagePicker()
  if (needed) return <LanguagePicker onDone={dismiss} />
  return children
}
