import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Check, ChevronDown, Languages } from "lucide-react"
import { useI18n } from "./I18nContext.jsx"

// Every option is labelled in its OWN script, never translated into the
// active one. A user who has the app stuck in a language they can't read
// needs to find their way out by recognising "தமிழ்" on sight — a list that
// says "Tamil / Hindi / Telugu" in Telugu is useless to exactly the person
// most likely to be opening this menu.

// Header control for the farmer/admin AppShell and anywhere else that has
// room for an icon button but not a full row. Renders a real popover rather
// than a native <select> so the options can carry both scripts side by side.
export function LanguageSwitcher({ align = "right", showLabel = true }) {
  const { lang, setLang, languages, language, t } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--overlay-3)] px-2.5 text-sm font-medium text-[var(--color-text-primary)] outline-none transition-colors hover:border-[var(--color-border-hover)]"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("language.change")}
      >
        <Languages size={16} className="shrink-0 text-[var(--color-text-secondary)]" />
        {showLabel && <span className="hidden sm:inline">{language.nativeLabel}</span>}
        <ChevronDown size={13} className={`shrink-0 text-[var(--color-text-muted)] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className={`absolute z-50 mt-1.5 min-w-[11rem] overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-1 shadow-lg ${
              align === "right" ? "right-0" : "left-0"
            }`}
          >
            {languages.map((option) => (
              <li key={option.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={option.code === lang}
                  onClick={() => {
                    setLang(option.code)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                    option.code === lang
                      ? "bg-[var(--overlay-8)] font-medium text-[var(--color-text-primary)]"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--overlay-5)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <span className="flex-1">
                    {option.nativeLabel}
                    {option.code !== "en" && <span className="ml-1.5 text-xs text-[var(--color-text-muted)]">{option.label}</span>}
                  </span>
                  {option.code === lang && <Check size={14} className="shrink-0 text-[var(--color-brand-text)]" />}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

// Row form for the buyer app's drawer, which has the width for a label on the
// left and the control on the right — same pattern as the theme row it sits
// next to. A grid of tappable chips rather than a dropdown: a 44px target per
// language is far easier on a phone than opening a menu and hitting a 32px
// row inside it.
export function LanguageChoiceGrid({ onChange }) {
  const { lang, setLang, languages } = useI18n()

  return (
    <div className="grid grid-cols-2 gap-1.5">
      {languages.map((option) => (
        <button
          key={option.code}
          type="button"
          onClick={() => {
            setLang(option.code)
            onChange?.(option.code)
          }}
          className={`flex min-h-[44px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors ${
            option.code === lang
              ? "border-[var(--color-brand-500)] bg-[var(--color-brand-500)]/10 text-[var(--color-text-primary)]"
              : "border-[var(--color-border)] bg-[var(--overlay-3)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]"
          }`}
        >
          <span className="text-sm font-medium leading-tight">{option.nativeLabel}</span>
          {option.code !== "en" && <span className="text-[11px] leading-tight text-[var(--color-text-muted)]">{option.label}</span>}
        </button>
      ))}
    </div>
  )
}
