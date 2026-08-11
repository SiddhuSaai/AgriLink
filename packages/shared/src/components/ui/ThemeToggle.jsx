import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { useT } from "@shared/i18n/index.js"

function getInitialTheme() {
  return document.documentElement.getAttribute("data-theme") || "dark"
}

export function ThemeToggle() {
  const { t } = useT()
  const [theme, setTheme] = useState(getInitialTheme)

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme)
    localStorage.setItem("theme", theme)
  }, [theme])

  return (
    <button
      type="button"
      onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--color-border)] bg-[var(--overlay-3)] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-border-hover)] hover:text-[var(--color-text-primary)]"
      aria-label={t("common.toggleTheme")}
    >
      {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}
