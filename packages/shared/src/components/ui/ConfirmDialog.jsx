import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { AlertTriangle, Trash2, Info } from "lucide-react"
import { Button } from "./Primitives.jsx"
import { useT } from "@shared/i18n/index.js"

// Promise-based replacement for window.confirm(), driven by ToastProvider's
// `confirm()`. The native dialog blocks the JS thread, can't be styled, is
// suppressible by the browser, and in a polished app reads like a phishing
// popup — but it was guarding every destructive action in all three apps.
//
// Keeps the same call shape (`if (await confirm(...))`) so adopting it is a
// one-line change at each call site.

const TONES = {
  danger: { icon: Trash2, accent: "var(--color-danger)", tint: "var(--color-danger-soft)", variant: "danger" },
  warning: { icon: AlertTriangle, accent: "var(--color-warning)", tint: "var(--color-warning-soft)", variant: "primary" },
  info: { icon: Info, accent: "var(--color-brand-text)", tint: "var(--overlay-8)", variant: "primary" },
}

export function ConfirmDialog({ state, onClose }) {
  const { t } = useT()
  const confirmRef = useRef(null)
  const open = !!state

  // Focus the primary action on open so the dialog is immediately keyboard
  // operable, and close on Escape — both things window.confirm gave for free
  // and a custom dialog has to earn back.
  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement
    confirmRef.current?.focus()

    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose(false)
    }
    document.addEventListener("keydown", onKeyDown)

    // Freeze background scroll while the dialog owns the screen.
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    return () => {
      document.removeEventListener("keydown", onKeyDown)
      document.body.style.overflow = prevOverflow
      previouslyFocused?.focus?.()
    }
  }, [open, onClose])

  if (!open || typeof document === "undefined") return null

  const tone = TONES[state.tone || "danger"]
  const Icon = tone.icon

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        // Backdrop click cancels — but only when the press STARTS on the
        // backdrop, so a drag that begins inside the dialog and ends outside
        // doesn't dismiss it.
        if (e.target === e.currentTarget) onClose(false)
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={state.description ? "confirm-desc" : undefined}
        className="animate-snack-in w-full max-w-sm rounded-t-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 shadow-2xl sm:rounded-2xl"
      >
        <div className="flex gap-3">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
            style={{ background: tone.tint, color: tone.accent }}
          >
            <Icon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="confirm-title" className="text-base font-semibold text-[var(--color-text-primary)]">
              {state.title}
            </h2>
            {state.description && (
              <p id="confirm-desc" className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                {state.description}
              </p>
            )}
          </div>
        </div>

        {/* Cancel first in DOM order but visually last on desktop: the safe
            option should be the one a hurried click lands on, and the
            destructive one should never sit under the thumb by default. */}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {/* Only the DEFAULTS are translated here. title/description and any
              explicit confirm/cancel label arrive already-translated from the
              call site, which is the only place that knows what the action is. */}
          <Button type="button" variant="ghost" onClick={() => onClose(false)}>
            {state.cancelLabel || t("common.cancel")}
          </Button>
          <Button ref={confirmRef} type="button" variant={tone.variant} onClick={() => onClose(true)}>
            {state.confirmLabel || t("common.confirm")}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  )
}
