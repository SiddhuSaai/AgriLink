import { useRef, useState } from "react"
import { Send } from "lucide-react"
import { Button } from "../ui/Primitives.jsx"

const MODES = [
  { value: "hybrid", label: "Hybrid" },
  { value: "vector", label: "Vector" },
  { value: "text", label: "Text" },
]

export function Composer({ onSend, disabled, mode, onModeChange, placeholder = "Ask about your documents..." }) {
  const [value, setValue] = useState("")
  const textareaRef = useRef(null)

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
        placeholder={placeholder}
        rows={1}
        className="max-h-40 min-h-[2.25rem] w-full resize-none bg-transparent px-1 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] outline-none"
      />
      <div className="flex items-center justify-between gap-2">
        {onModeChange ? (
          <div className="flex rounded-lg border border-[var(--color-border)] bg-[var(--overlay-3)] p-0.5 text-xs">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => onModeChange(m.value)}
                className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                  mode === m.value
                    ? "bg-[var(--color-brand-500)] text-[var(--color-on-brand)]"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {m.label}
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
