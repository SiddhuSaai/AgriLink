import { forwardRef } from "react"
import { Loader2 } from "lucide-react"

const BUTTON_VARIANTS = {
  primary: "bg-[var(--color-brand-500)] text-[var(--color-on-brand)] hover:bg-[var(--color-brand-400)] border border-transparent",
  outline:
    "bg-transparent text-[var(--color-text-primary)] border border-[var(--color-border)] hover:border-[var(--color-border-hover)] hover:bg-[var(--overlay-5)]",
  ghost:
    "bg-transparent text-[var(--color-text-secondary)] border border-transparent hover:bg-[var(--overlay-5)] hover:text-[var(--color-text-primary)]",
  danger: "bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger-border)] hover:bg-[var(--color-danger-soft)]",
}

const BUTTON_SIZES = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-base gap-2",
}

// Exported so router <Link>s can look like buttons without nesting a <button>
// inside an <a> (invalid HTML, breaks keyboard/screen-reader semantics).
export function buttonClass(variant = "primary", size = "md", className = "") {
  return `inline-flex items-center justify-center rounded-xl font-medium transition-colors duration-100 disabled:opacity-50 disabled:pointer-events-none ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`
}

// forwardRef so callers can focus it programmatically — ConfirmDialog autofocuses
// its primary action on open, which is one of the things window.confirm gave for
// free and a custom dialog has to earn back.
export const Button = forwardRef(function Button(
  { variant = "primary", size = "md", loading = false, className = "", children, disabled, ...props },
  ref
) {
  return (
    <button ref={ref} className={buttonClass(variant, size, className)} disabled={disabled || loading} {...props}>
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  )
})

export function Pill({ children, className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--overlay-5)] px-3 py-1 text-xs font-medium text-[var(--color-text-secondary)] ${className}`}
    >
      {children}
    </span>
  )
}

export function Input({ className = "", ...props }) {
  return (
    <input
      className={`h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] px-3.5 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none transition-colors focus:border-[var(--color-brand-500)] ${className}`}
      {...props}
    />
  )
}

export function Select({ className = "", children, ...props }) {
  return (
    <select
      className={`h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] px-3 text-sm text-[var(--color-text-primary)] outline-none transition-colors focus:border-[var(--color-brand-500)] ${className}`}
      {...props}
    >
      {children}
    </select>
  )
}

export function Textarea({ className = "", ...props }) {
  return (
    <textarea
      className={`w-full rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] px-3.5 py-3 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none transition-colors focus:border-[var(--color-brand-500)] ${className}`}
      {...props}
    />
  )
}

export function Spinner({ size = 16, className = "" }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />
}

const BADGE_TONES = {
  neutral: "bg-[var(--overlay-8)] text-[var(--color-text-secondary)]",
  success: "bg-[var(--color-success-soft)] text-[var(--color-success)]",
  warning: "bg-[var(--color-warning-soft)] text-[var(--color-warning)]",
  danger: "bg-[var(--color-danger-soft)] text-[var(--color-danger)]",
}

export function Badge({ tone = "neutral", children }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${BADGE_TONES[tone]}`}>{children}</span>
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--color-border)] px-6 py-16 text-center">
      {Icon && (
        <div className="grid h-12 w-12 place-items-center rounded-full bg-[var(--overlay-5)] text-[var(--color-text-muted)]">
          <Icon size={22} />
        </div>
      )}
      <div>
        <p className="font-medium text-[var(--color-text-primary)]">{title}</p>
        {description && <p className="mt-1 max-w-sm text-sm text-[var(--color-text-muted)]">{description}</p>}
      </div>
      {action}
    </div>
  )
}
