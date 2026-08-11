import { useState } from "react"
import { Link } from "react-router-dom"
import { Menu, Sprout } from "lucide-react"
import { useAuth } from "../../context/AuthContext.jsx"
import { ThemeToggle } from "../ui/ThemeToggle.jsx"
import { buttonClass } from "../ui/Primitives.jsx"
import { MobileMenu } from "./MobileMenu.jsx"

const LINKS = [
  { href: "#features", label: "Features" },
  { href: "#stack", label: "Stack" },
]

export function Navbar() {
  const [open, setOpen] = useState(false)
  const { user } = useAuth()

  return (
    // MobileMenu renders position:fixed panels — they must NOT be inside this
    // header. backdrop-blur-lg makes the header a containing block for any
    // fixed descendant (same mechanism as transform/filter), which silently
    // shrinks a fixed child's inset-y-0 to the header's own 64px box instead
    // of the viewport. Keep MobileMenu as a sibling, after </header>.
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-bg-primary)]/80 backdrop-blur-lg">
      <div className="section-container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--color-brand-500)] text-[var(--color-on-brand)]">
            <Sprout size={16} />
          </span>
          AgriLink
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          {user ? (
            <Link to="/app" className={buttonClass("primary", "sm")}>
              Open App
            </Link>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3 py-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
                Log in
              </Link>
              <Link to="/register" className={buttonClass("primary", "sm")}>
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-lg text-[var(--color-text-primary)] md:hidden"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>
      </div>
      </header>

      <MobileMenu open={open} onClose={() => setOpen(false)} links={LINKS} user={user} />
    </>
  )
}
