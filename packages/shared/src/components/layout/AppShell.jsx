import { useState } from "react"
import { NavLink, Link, useNavigate } from "react-router-dom"
import { Sprout, LogOut, Menu, X } from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { useAuth } from "../../context/AuthContext.jsx"
import { useNavConfig } from "../../context/NavConfigContext.jsx"
import { ThemeToggle } from "../ui/ThemeToggle.jsx"
import { LanguageSwitcher, useT } from "@shared/i18n/index.js"

// Same component powers three different responsive states: the icon-only
// tablet rail, the full desktop sidebar, and the mobile drawer — forceLabel
// exists because the drawer is a conditionally-rendered subtree (not just
// CSS-hidden), so it can't rely on the sidebar's md/lg breakpoint classes.
//
// Items arrive from each app's nav.js carrying `labelKey`, not `label` — a
// module-level constant array can't call a hook, so the label is resolved
// here at render time instead. See CLAUDE.md / apps/*/src/nav.js.
function NavItem({ item, forceLabel = false }) {
  const { t } = useT()

  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
          forceLabel ? "justify-start" : "md:justify-center lg:justify-start"
        } ${
          isActive
            ? "bg-[var(--color-brand-500)] text-[var(--color-on-brand)]"
            : "text-[var(--color-text-secondary)] hover:bg-[var(--overlay-5)] hover:text-[var(--color-text-primary)]"
        }`
      }
    >
      <item.icon size={18} className="shrink-0" />
      <span className={forceLabel ? "inline" : "hidden lg:inline"}>{t(item.labelKey)}</span>
    </NavLink>
  )
}

// Each app (farmer/buyer/admin) is now its own deployable, role-fixed
// frontend — so there's no per-role branching left inside AppShell itself.
// navItems/secondaryItems/badge come from NavConfigProvider, set once at
// each app's root — that's what lets pages shared verbatim across apps
// (Assistant, SearchPlayground, Settings) keep calling plain
// <AppShell title="..."> without knowing which app they're running in.
// Links to Settings when there's a Settings route to link to (farmer/buyer);
// otherwise renders the same identity chip as plain, non-interactive markup
// (admin — see NavConfigContext.jsx for why) instead of a dead link.
function Identity({ settingsPath, className, children }) {
  const { t } = useT()

  if (!settingsPath) return <div className={className}>{children}</div>
  return (
    <Link to={settingsPath} className={`${className} hover:bg-[var(--overlay-5)]`} title={t("nav.accountSettings")}>
      {children}
    </Link>
  )
}

export function AppShell({ title, children }) {
  const { user, logout } = useAuth()
  const { navItems, secondaryItems, badge, settingsPath } = useNavConfig()
  const { t } = useT()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate("/")
  }

  return (
    <div className="min-h-dvh bg-[var(--color-bg-primary)]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-20 flex-col border-r border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3 md:flex lg:w-64 lg:p-4">
        <Link to="/" className="mb-6 flex items-center gap-2 px-1 font-semibold text-[var(--color-text-primary)]">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--color-brand-500)] text-[var(--color-on-brand)]">
            <Sprout size={16} />
          </span>
          <span className="hidden items-center gap-1.5 lg:flex">
            AgriLink
            {badge && (
              <span className="rounded-md bg-[var(--overlay-8)] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                {badge}
              </span>
            )}
          </span>
        </Link>

        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => (
            <NavItem key={item.to} item={item} />
          ))}
          {secondaryItems.length > 0 && (
            <>
              <div className="my-2 border-t border-[var(--color-border)]" />
              {secondaryItems.map((item) => (
                <NavItem key={item.to} item={item} />
              ))}
            </>
          )}
        </nav>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--overlay-5)] hover:text-[var(--color-danger)] lg:justify-start"
        >
          <LogOut size={18} className="shrink-0" />
          <span className="hidden lg:inline">{t("common.logout")}</span>
        </button>
      </aside>

      <div className="md:pl-20 lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[var(--color-border)] bg-[color-mix(in_oklch,var(--color-bg-primary)_95%,transparent)] px-4 backdrop-blur-lg sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-lg text-[var(--color-text-primary)] md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label={t("nav.openMenu")}
            >
              <Menu size={18} />
            </button>
            <h1 className="text-lg font-semibold text-[var(--color-text-primary)]">{title}</h1>
          </div>
          <div className="flex items-center gap-3">
            {/* Deliberately not hidden behind a breakpoint like the identity
                chip next to it: a user who has the app in a language they
                can't read needs the way out on the screen they're actually
                on, and that is overwhelmingly a phone. */}
            <LanguageSwitcher />
            <ThemeToggle />
            <Identity
              settingsPath={settingsPath}
              className="hidden items-center gap-2 rounded-lg px-1.5 py-1 transition-colors sm:flex"
            >
              <div className="grid h-8 w-8 place-items-center rounded-full bg-[var(--color-brand-500)] text-xs font-semibold text-[var(--color-on-brand)]">
                {user?.name?.[0]?.toUpperCase() || "?"}
              </div>
              <span className="max-w-[10rem] truncate text-sm text-[var(--color-text-secondary)]">{user?.name}</span>
            </Identity>
          </div>
        </header>

        <main className="p-4 pb-24 sm:p-6 md:pb-6">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--color-border)] bg-[color-mix(in_oklch,var(--color-bg-secondary)_95%,transparent)] pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                isActive ? "text-[var(--color-brand-400)]" : "text-[var(--color-text-muted)]"
              }`
            }
          >
            <item.icon size={20} />
            {t(item.labelKey)}
          </NavLink>
        ))}
      </nav>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/60 md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              className="fixed inset-y-0 left-0 z-40 flex w-72 flex-col gap-1 border-r border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5 md:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="font-semibold text-[var(--color-text-primary)]">{user?.name}</span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="grid h-9 w-9 place-items-center rounded-full bg-[var(--overlay-8)] text-[var(--color-text-primary)]"
                  aria-label={t("nav.closeMenu")}
                >
                  <X size={16} />
                </button>
              </div>
              <p className="mb-4 truncate text-xs text-[var(--color-text-muted)]">{user?.phone || user?.email}</p>

              {navItems.map((item) => (
                <NavItem key={item.to} item={item} forceLabel />
              ))}
              {secondaryItems.length > 0 && (
                <>
                  <div className="my-2 border-t border-[var(--color-border)]" />
                  {secondaryItems.map((item) => (
                    <NavItem key={item.to} item={item} forceLabel />
                  ))}
                </>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--color-danger)] transition-colors hover:bg-[var(--color-danger-soft)]"
              >
                <LogOut size={18} />
                {t("common.logout")}
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
