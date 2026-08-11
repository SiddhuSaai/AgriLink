import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { CheckCircle2, AlertTriangle, XCircle, Info, Loader2, X } from "lucide-react"
import { useT } from "@shared/i18n/index.js"

// Rendered by ToastProvider — see context/ToastContext.jsx for the API and the
// reasoning behind having three distinct surfaces.
//
// Portaled to <body> rather than rendered in place. That's load-bearing, not
// tidiness: the buyer app's sticky header uses backdrop-blur, and an element
// with backdrop-filter becomes the containing block for position:fixed
// descendants — a toast inside that subtree would size itself against the
// header instead of the viewport. See CLAUDE.md "Known gotchas".

const VARIANTS = {
  success: {
    icon: CheckCircle2,
    accent: "var(--color-success)",
    tint: "var(--color-success-soft)",
    role: "status",
    live: "polite",
  },
  error: {
    icon: XCircle,
    accent: "var(--color-danger)",
    tint: "var(--color-danger-soft)",
    // Errors interrupt: a screen-reader user needs to hear a failure now, not
    // after whatever they're currently reading finishes.
    role: "alert",
    live: "assertive",
  },
  warning: {
    icon: AlertTriangle,
    accent: "var(--color-warning)",
    tint: "var(--color-warning-soft)",
    role: "status",
    live: "polite",
  },
  info: {
    icon: Info,
    accent: "var(--color-brand-text)",
    tint: "var(--overlay-8)",
    role: "status",
    live: "polite",
  },
  loading: {
    icon: Loader2,
    accent: "var(--color-text-muted)",
    tint: "var(--overlay-8)",
    role: "status",
    live: "polite",
  },
}

function ToastRow({ toast, onDismiss }) {
  const { t } = useT()
  const meta = VARIANTS[toast.variant] || VARIANTS.info
  const Icon = meta.icon
  const [leaving, setLeaving] = useState(false)

  const close = () => {
    // Let the exit animation play before the node is actually removed;
    // unmounting immediately makes toasts vanish rather than dismiss.
    setLeaving(true)
    setTimeout(() => onDismiss(toast.id), 160)
  }

  return (
    <div
      role={meta.role}
      aria-live={meta.live}
      className={`pointer-events-auto flex w-full items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3 shadow-lg ${
        leaving ? "animate-toast-out" : "animate-toast-in"
      }`}
      style={{ borderLeft: `3px solid ${meta.accent}` }}
    >
      <span
        className="mt-px grid h-6 w-6 shrink-0 place-items-center rounded-lg"
        style={{ background: meta.tint, color: meta.accent }}
      >
        <Icon size={14} className={toast.variant === "loading" ? "animate-spin" : undefined} />
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-snug text-[var(--color-text-primary)]">
          {toast.title}
          {toast.count > 1 && (
            <span className="ml-1.5 rounded-full bg-[var(--overlay-8)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-text-muted)]">
              {t("common.timesCount", { count: toast.count })}
            </span>
          )}
        </p>
        {toast.description && (
          <p className="mt-0.5 break-words text-xs leading-snug text-[var(--color-text-muted)]">{toast.description}</p>
        )}
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action.onClick?.()
              close()
            }}
            className="mt-1.5 text-xs font-semibold text-[var(--color-brand-text)] hover:underline"
          >
            {toast.action.label}
          </button>
        )}
      </div>

      {toast.variant !== "loading" && (
        <button
          type="button"
          onClick={close}
          aria-label={t("common.dismissNotification")}
          className="-m-1 shrink-0 rounded-lg p-1 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--overlay-8)] hover:text-[var(--color-text-primary)]"
        >
          <X size={14} />
        </button>
      )}
    </div>
  )
}

function Snackbar({ snack, onClose }) {
  const { t } = useT()
  const timer = useRef(null)

  useEffect(() => {
    if (!snack) return
    clearTimeout(timer.current)
    if (Number.isFinite(snack.duration)) {
      timer.current = setTimeout(onClose, snack.duration)
    }
    return () => clearTimeout(timer.current)
  }, [snack, onClose])

  if (!snack) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-snack-in pointer-events-auto flex w-full items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] px-4 py-3 shadow-xl"
    >
      <p className="min-w-0 flex-1 truncate text-sm text-[var(--color-text-primary)]">{snack.message}</p>
      {snack.actionLabel && (
        <button
          type="button"
          onClick={() => {
            snack.onAction?.()
            onClose()
          }}
          className="shrink-0 text-xs font-bold uppercase tracking-wide text-[var(--color-brand-text)] hover:underline"
        >
          {snack.actionLabel}
        </button>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label={t("common.dismiss")}
        className="-mr-1 shrink-0 rounded-lg p-1 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--overlay-8)] hover:text-[var(--color-text-primary)]"
      >
        <X size={14} />
      </button>
    </div>
  )
}

export function ToastViewport({ toasts, onDismiss, snack, onSnackClose }) {
  // SSR/first-paint guard — createPortal needs a real document.body.
  if (typeof document === "undefined") return null

  return createPortal(
    <>
      {/* Toast stack. `pointer-events-none` on the container with
          `pointer-events-auto` per row means the empty space around the
          toasts never intercepts clicks on the page underneath — otherwise a
          full-width fixed container would swallow taps across the whole top
          of the screen. */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-[9999] flex flex-col items-center gap-2 px-3 pt-3 sm:inset-x-auto sm:right-4 sm:top-4 sm:items-end sm:px-0 sm:pt-0"
        style={{ maxWidth: "min(100vw, 24rem)", marginLeft: "auto" }}
      >
        {toasts.map((t) => (
          <ToastRow key={t.id} toast={t} onDismiss={onDismiss} />
        ))}
      </div>

      {/* Snackbar sits at the bottom, out of the toast stack's way, so an
          actionable bar and a status toast can coexist without overlapping.
          Extra bottom padding clears iOS home-indicator safe area. */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[9998] flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:justify-start sm:pl-4"
        style={{ maxWidth: "min(100vw, 28rem)" }}
      >
        <Snackbar snack={snack} onClose={onSnackClose} />
      </div>
    </>,
    document.body
  )
}
