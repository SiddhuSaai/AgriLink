import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react"
import { ToastViewport } from "../components/ui/Toast.jsx"
import { ConfirmDialog } from "../components/ui/ConfirmDialog.jsx"
import { useT } from "@shared/i18n/index.js"

// ---------------------------------------------------------------------------
// The one canonical feedback channel for all three apps.
//
// Before this, feedback was scattered and inconsistent: some actions set a
// local `error` string that rendered inline, some threw away failures in a
// silent `catch {}`, some used the browser's blocking `confirm()`, and most
// successful actions gave no acknowledgement at all — a farmer clicking
// "Delete listing" saw a row vanish with no confirmation that it worked, and
// a failed delete looked identical to a successful one.
//
// Three surfaces, deliberately distinct rather than one component doing
// everything:
//
//   toast.*    — transient status, stacks top-right. "It worked" / "It didn't."
//                Never blocks. This is the default for almost everything.
//   snackbar.* — bottom-anchored, single slot, carries ONE action button.
//                For outcomes with a natural follow-up ("Added to cart →
//                View cart", "Address removed → Undo"). Single-slot because
//                a stack of actionable bars is a decision pile-up, not
//                feedback.
//   confirm()  — a real promise-based dialog replacing window.confirm(),
//                which is blocking, unstyleable, and looks like a phishing
//                popup in a modern app.
//
// Everything is portaled to <body> by the viewport components. That's not
// incidental: the buyer app's sticky header uses backdrop-blur, which makes
// it a containing block for position:fixed descendants — a toast rendered
// inside that subtree would resolve `inset-0` against the header's 64px
// height instead of the viewport. See CLAUDE.md "Known gotchas".
// ---------------------------------------------------------------------------

const ToastContext = createContext(null)

const DEFAULT_DURATION = { success: 3500, info: 3500, warning: 5000, error: 6000, loading: Infinity }
// Errors get longer than successes on purpose: a success is a confirmation the
// user already expects and can ignore, an error carries information they may
// need to read and act on.

const MAX_VISIBLE = 4

let nextId = 0

// Must be mounted INSIDE <I18nProvider> — toast.promise falls back to
// translated copy when a caller doesn't supply its own, so this provider is a
// consumer of the i18n context, not a peer of it.
export function ToastProvider({ children }) {
  const { t } = useT()
  const [toasts, setToasts] = useState([])
  const [snack, setSnack] = useState(null)
  const [confirmState, setConfirmState] = useState(null)
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id))
    const timer = timers.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timers.current.delete(id)
    }
  }, [])

  const schedule = useCallback(
    (id, duration) => {
      if (!Number.isFinite(duration)) return
      const existing = timers.current.get(id)
      if (existing) clearTimeout(existing)
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), duration)
      )
    },
    [dismiss]
  )

  const push = useCallback(
    ({ variant = "info", title, description, duration, action }) => {
      const id = ++nextId
      const resolved = duration ?? DEFAULT_DURATION[variant] ?? DEFAULT_DURATION.info

      setToasts((list) => {
        // Collapse an identical consecutive toast into a count instead of
        // stacking duplicates — clicking "Add to cart" five times should read
        // as one message with a ×5, not five identical bars.
        const last = list[list.length - 1]
        if (last && last.variant === variant && last.title === title && last.description === description) {
          const bumped = { ...last, count: (last.count || 1) + 1 }
          schedule(last.id, resolved)
          return [...list.slice(0, -1), bumped]
        }
        // Oldest falls off the top once the stack is full, so a burst of
        // activity can't push the page's own content off screen.
        const next = [...list, { id, variant, title, description, action, count: 1 }]
        return next.length > MAX_VISIBLE ? next.slice(next.length - MAX_VISIBLE) : next
      })

      schedule(id, resolved)
      return id
    },
    [schedule]
  )

  // Replaces a live toast in place — used by toast.promise to turn a
  // "Saving…" spinner into "Saved" without the row jumping position.
  const update = useCallback(
    (id, { variant, title, description, duration, action }) => {
      setToasts((list) =>
        list.map((t) =>
          t.id === id
            ? { ...t, variant: variant ?? t.variant, title: title ?? t.title, description, action, count: 1 }
            : t
        )
      )
      schedule(id, duration ?? DEFAULT_DURATION[variant] ?? DEFAULT_DURATION.info)
    },
    [schedule]
  )

  const toast = useMemo(() => {
    const make = (variant) => (title, opts = {}) =>
      push({ variant, title, ...(typeof opts === "string" ? { description: opts } : opts) })

    return {
      success: make("success"),
      error: make("error"),
      warning: make("warning"),
      info: make("info"),
      loading: make("loading"),
      custom: push,
      dismiss,

      // Wraps an async action end-to-end: shows a loading row immediately,
      // then swaps it for the success or error outcome. Returns the original
      // promise's value so callers can keep using the result, and RE-THROWS on
      // failure so an awaiting caller still sees the error — a feedback helper
      // must never silently swallow the thing it's reporting on.
      //
      // The fallback copy stays a destructuring default rather than an `||`
      // — a default is evaluated at call time in this closure, so `t` resolves
      // against whatever language is active when the action actually runs.
      async promise(promise, { loading = t("common.working"), success = t("common.done"), error } = {}) {
        const id = push({ variant: "loading", title: loading, duration: Infinity })
        try {
          const result = await promise
          update(id, {
            variant: "success",
            title: typeof success === "function" ? success(result) : success,
          })
          return result
        } catch (err) {
          update(id, {
            variant: "error",
            title: typeof error === "function" ? error(err) : error || t("common.somethingWentWrong"),
            description: error ? undefined : err?.message,
          })
          throw err
        }
      },
    }
  }, [push, update, dismiss, t])

  // Bottom snackbar — one at a time by design. A new one replaces the old.
  const snackbarApi = useMemo(
    () => ({
      show: (message, { actionLabel, onAction, variant = "neutral", duration = 5000 } = {}) => {
        setSnack({ id: ++nextId, message, actionLabel, onAction, variant, duration })
      },
      hide: () => setSnack(null),
    }),
    []
  )

  // Promise-based confirm. Resolves true/false, so callers read as a plain
  // `if (await confirm(...)) { ... }` — the same shape window.confirm had,
  // without the blocking browser chrome.
  const confirm = useCallback((options) => {
    return new Promise((resolve) => {
      setConfirmState({
        ...(typeof options === "string" ? { title: options } : options),
        resolve,
      })
    })
  }, [])

  const handleConfirmClose = useCallback(
    (result) => {
      setConfirmState((state) => {
        state?.resolve(result)
        return null
      })
    },
    []
  )

  const value = useMemo(
    () => ({ toast, snackbar: snackbarApi, confirm }),
    [toast, snackbarApi, confirm]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} snack={snack} onSnackClose={snackbarApi.hide} />
      <ConfirmDialog state={confirmState} onClose={handleConfirmClose} />
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error("useToast must be used within a ToastProvider")
  return ctx
}
