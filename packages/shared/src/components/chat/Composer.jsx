import { useRef, useState } from "react"
import { Send } from "lucide-react"
import { Button } from "../ui/Primitives.jsx"
import { useEnumLabel, useT } from "@shared/i18n/index.js"

// The retrieval mode is a closed vocabulary shared with the Search Playground,
// so the visible label comes from the enum namespace rather than a label field
// carried here — that keeps the two pickers reading identically in every
// language. The value itself stays the English string the server expects.
const MODES = ["hybrid", "vector", "text"]

export function Composer({ onSend, disabled, mode, onModeChange, placeholder }) {
  const { t } = useT()
  const enumLabel = useEnumLabel()
  const [value, setValue] = useState("")
  const textareaRef = useRef(null)

  // Resolved in the body rather than as a default parameter — a default is
  // evaluated at module scope, where there's no hook to call.
  const resolvedPlaceholder = placeholder || t("assistant.composer.placeholderDefault")

  const handleChange = (e) => {
    setValue(e.target.value)
    const el = textareaRef.current
    if (el) {
      el.style.height = "auto"
      el.style.height = `${Math.min(el.scrollHeight, 160)}px`
    }
  }

  const submit = () => {
    if (!value.trim() || disabled) return
    onSend(value.trim())
    setValue("")
    if (textareaRef.current) textareaRef.current.style.height = "auto"
  }

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className="card flex flex-col gap-2 p-3">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={resolvedPlaceholder}
        rows={1}
        className="max-h-40 min-h-[2.25rem] w-full resize-none bg-transparent px-1 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none"
      />
      <div className="flex items-center justify-between gap-2">
        {onModeChange ? (
          <div className="flex rounded-lg border border-[var(--color-border)] bg-[var(--overlay-3)] p-0.5 text-xs">
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onModeChange(m)}
                className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                  mode === m
                    ? "bg-[var(--color-brand-500)] text-[var(--color-on-brand)]"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {enumLabel("searchMode", m)}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <Button type="button" size="sm" onClick={submit} disabled={!value.trim() || disabled} className="rounded-full">
          <Send size={16} />
        </Button>
      </div>
    </div>
  )
}
