import { useRef, useEffect } from "react"
import { useT } from "@shared/i18n/index.js"

// Six separate boxes rather than one 6-char text field, matching what Indian
// users expect from every OTP screen they've ever used (Flipkart, UPI apps,
// banking). The extra work over a plain <input> is entirely in the keyboard
// and paste handling — get that wrong and it's worse than a single field:
//
//  - typing advances to the next box, and typing INTO a filled box replaces
//    that digit rather than being swallowed
//  - Backspace clears the current box, or steps back if it's already empty
//  - ArrowLeft/Right move between boxes, Home/End jump to the ends
//  - pasting a full code (the common case — copied from an SMS) fills every
//    box at once, from whichever box was focused, and ignores non-digits
//  - iOS/Android SMS autofill delivers the whole code into one box; the
//    length check in handleChange catches that and spreads it out
//
// `value` is the plain string ("", "12", "123456") — the parent owns it, so
// this stays a controlled component with no internal duplicate state.
export function OtpInput({ value = "", onChange, onComplete, length = 6, autoFocus = false, disabled = false, invalid = false }) {
  const { t } = useT()
  const inputsRef = useRef([])
  const digits = value.split("").slice(0, length)

  useEffect(() => {
    if (autoFocus) inputsRef.current[0]?.focus()
  }, [autoFocus])

  const setValue = (next) => {
    const clean = next.replace(/\D/g, "").slice(0, length)
    onChange(clean)
    if (clean.length === length) onComplete?.(clean)
    return clean
  }

  const focusBox = (index) => {
    const clamped = Math.max(0, Math.min(length - 1, index))
    const el = inputsRef.current[clamped]
    el?.focus()
    el?.select()
  }

  const handleChange = (index, raw) => {
    const typed = raw.replace(/\D/g, "")
    if (!typed) return

    // More than one digit means a paste or an SMS autofill landed in this box —
    // spread it across the boxes from here rather than keeping only the first.
    if (typed.length > 1) {
      const merged = (value.slice(0, index) + typed).slice(0, length)
      const next = setValue(merged)
      focusBox(next.length >= length ? length - 1 : next.length)
      return
    }

    const chars = value.padEnd(length, " ").split("")
    chars[index] = typed
    const next = setValue(chars.join("").trimEnd())
    if (index < length - 1) focusBox(index + 1)
    else if (next.length === length) inputsRef.current[index]?.blur()
  }

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      e.preventDefault()
      if (digits[index]) {
        const chars = value.padEnd(length, " ").split("")
        chars[index] = " "
        setValue(chars.join("").replace(/\s+$/, "").replace(/\s/g, ""))
        // Rebuild without collapsing earlier gaps: a cleared middle box should
        // leave the boxes before it untouched.
        const rebuilt = value.split("")
        rebuilt[index] = ""
        setValue(rebuilt.join(""))
      } else if (index > 0) {
        const rebuilt = value.split("")
        rebuilt[index - 1] = ""
        setValue(rebuilt.join(""))
        focusBox(index - 1)
      }
      return
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault()
      focusBox(index - 1)
    } else if (e.key === "ArrowRight") {
      e.preventDefault()
      focusBox(index + 1)
    } else if (e.key === "Home") {
      e.preventDefault()
      focusBox(0)
    } else if (e.key === "End") {
      e.preventDefault()
      focusBox(value.length)
    }
  }

  const handlePaste = (index, e) => {
    e.preventDefault()
    const pasted = (e.clipboardData.getData("text") || "").replace(/\D/g, "")
    if (!pasted) return
    const merged = (value.slice(0, index) + pasted).slice(0, length)
    const next = setValue(merged)
    focusBox(next.length >= length ? length - 1 : next.length)
  }

  return (
    <div className="flex items-center gap-2 sm:gap-3" role="group" aria-label={t("common.otp.groupLabel", { length })}>
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={(el) => (inputsRef.current[i] = el)}
          // `tel` rather than `number`: gets the numeric keypad on mobile
          // without the spinner arrows or the scroll-changes-the-value bug.
          type="tel"
          inputMode="numeric"
          // Only the first box advertises one-time-code, so the browser/OS
          // autofill drops the whole SMS code in one place instead of racing
          // to fill six fields.
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={length}
          disabled={disabled}
          aria-label={t("common.otp.digitLabel", { index: i + 1 })}
          aria-invalid={invalid || undefined}
          value={digits[i] || ""}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={(e) => handlePaste(i, e)}
          onFocus={(e) => e.target.select()}
          className={`h-12 w-full min-w-0 rounded-lg border-2 bg-[var(--overlay-3)] text-center text-lg font-semibold tabular-nums text-[var(--color-text-primary)] outline-none transition-colors disabled:opacity-50 sm:h-14 sm:text-xl ${
            invalid
              ? "border-[var(--color-danger)]"
              : digits[i]
                ? "border-[var(--color-brand-500)]"
                : "border-[var(--color-border)] focus:border-[var(--color-brand-500)]"
          }`}
        />
      ))}
    </div>
  )
}
