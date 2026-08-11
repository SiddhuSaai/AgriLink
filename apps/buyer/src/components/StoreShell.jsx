import { useEffect, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { Menu, X, ShoppingCart, Search as SearchIcon, LogOut, Package, ChevronRight, ChevronDown } from "lucide-react"
import { useAuth } from "@shared/context/AuthContext.jsx"
import { useCart } from "@shared/hooks/useCart.js"
import { buttonClass } from "@shared/components/ui/Primitives.jsx"
import { useCategories } from "@shared/hooks/useCategories.js"
import { LanguageChoiceGrid, LanguageSwitcher, useContentTranslation, useT } from "@shared/i18n/index.js"
import { formatPhone } from "@shared/lib/format.js"
import { SearchOverlay } from "./SearchOverlay.jsx"

// Deeper/lower-frequency destinations live in the hamburger drawer, not the
// header — cart and search stay visible everywhere instead (see the redesign
// research: burying cart access behind a menu tap is a common ecommerce
// navigation mistake). Farming Assistant and Search Playground are
// farmer-only — not buyer-facing features, so they're not routes in this app
// at all, not just hidden here. No separate "Profile" entry here — the
// identity card above already links to /profile.
// `labelKey`, not `label`: a module-level array can't call useT(), so the
// lookup moves to the render site — same contract as each app's nav.js.
const DRAWER_LINKS = [{ to: "/orders", labelKey: "store.drawer.yourOrders", icon: Package }]

// Text dropdown rather than an icon toggle — reads/writes the same
// data-theme attribute + localStorage key as the shared ThemeToggle button
// used elsewhere, just with a more explicit "Light"/"Dark" label for the
// drawer's more spacious row.
function ThemeSelect() {
  const { t } = useT()
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute("data-theme") || "dark")

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme)
    localStorage.setItem("theme", theme)
  }, [theme])

  return (
    <div className="relative">
      <select
        value={theme}
        onChange={(e) => setTheme(e.target.value)}
        className="h-9 appearance-none rounded-lg border border-[var(--color-border)] bg-[var(--overlay-3)] py-1.5 pl-3 pr-8 text-sm font-medium text-[var(--color-text-primary)] outline-none transition-colors hover:border-[var(--color-border-hover)] focus:border-[var(--color-brand-500)]"
      >
        {/* Only the visible text is translated — the value is what goes into
            data-theme and localStorage, so it stays English. */}
        <option value="light">{t("common.themeLight")}</option>
        <option value="dark">{t("common.themeDark")}</option>
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
    </div>
  )
}

// The buyer app's storefront chrome — sticky single-row top app bar
// (hamburger, logo, search icon, cart badge) + full-page search takeover +
// slide-out category/nav drawer (account identity, theme, logout, and
// secondary destinations all live here, not in the header — no bottom nav).
// Distinct from the shared dashboard-style AppShell (sidebar) used by
// farmer/admin and by this app's own Assistant/SearchPlayground/Settings
// pages — a shopper needs ecommerce-app chrome, not dashboard chrome. Works
// whether or not `user` is logged in: Marketplace/ProductDetail are public,
// only account-specific actions gate.
export function StoreShell({ children }) {
  const { user, logout } = useAuth()
  const { t } = useT()
  // Category names are admin-authored CONTENT, not UI copy — they come off the
  // document's own i18n sub-document, never from a t() key.
  const { tc } = useContentTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  // Admin-managed taxonomy, shared cache — the rail on the home page and this
  // drawer both call the hook and only one request goes out.
  const { categories } = useCategories()

  // Only fetches when logged in — an anonymous visitor has no cart to badge.
  const { cart } = useCart(!!user)
  const cartCount = cart?.items?.reduce((sum, i) => sum + i.quantity, 0) || 0

  const handleCategoryClick = (category) => {
    setDrawerOpen(false)
    navigate(`/?category=${encodeURIComponent(category)}`)
  }

  const handleLogout = () => {
    setDrawerOpen(false)
    logout()
    navigate("/")
  }

  // Account-only destinations redirect a logged-out visitor to login instead
  // of hitting ProtectedRoute's own redirect — same result, but avoids the
  // extra bounce and lets us close the drawer/menu in the same click.
  const guardedNavigate = (to) => (e) => {
    if (!user) {
      e.preventDefault()
      setDrawerOpen(false)
      navigate("/login")
    } else {
      setDrawerOpen(false)
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--color-bg-primary)]">
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[color-mix(in_oklch,var(--color-bg-primary)_95%,transparent)] backdrop-blur-lg">
        <div className="section-container flex h-16 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-[var(--color-text-primary)] hover:bg-[var(--overlay-5)]"
            aria-label={t("common.openMenu")}
          >
            <Menu size={20} />
          </button>
          <Link to="/" className="flex shrink-0 items-center gap-2 font-semibold text-[var(--color-text-primary)]">
            <img src="/logo/agri_logo.png" alt="AgriLink" className="h-8 w-8 rounded-lg object-cover" />
            <span className="hidden sm:inline">AgriLink</span>
          </Link>

          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="grid h-10 w-10 place-items-center rounded-lg text-[var(--color-text-primary)] hover:bg-[var(--overlay-5)]"
              aria-label={t("common.search")}
            >
              <SearchIcon size={19} />
            </button>
            {/* Reachable without opening the drawer — a visitor who landed on
                a page they can't read shouldn't have to find the hamburger
                first. showLabel={false} keeps it to icon + chevron so the
                single-row header doesn't grow. Its popover is `absolute`
                inside its own relative wrapper, so the backdrop-blur
                containing-block gotcha below doesn't apply here. */}
            <LanguageSwitcher showLabel={false} />
            <Link
              to="/cart"
              onClick={guardedNavigate("/cart")}
              className="relative grid h-10 w-10 place-items-center rounded-lg text-[var(--color-text-primary)] hover:bg-[var(--overlay-5)]"
              aria-label={t("store.header.cart")}
            >
              <ShoppingCart size={19} />
              {cartCount > 0 && (
                <span className="absolute right-0 top-0 grid h-4 min-w-[16px] place-items-center rounded-full bg-[var(--color-danger)] px-1 text-[10px] font-semibold text-white">
                  {cartCount > 9 ? "9+" : cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      <main>{children}</main>

      {/* Drawer — sibling rendered after </header>, never nested inside it:
          backdrop-blur-lg on <header> makes it a containing block for fixed
          descendants, which would silently squash a fixed child's inset-y-0
          to the header's own height instead of the viewport. See CLAUDE.md
          "Known gotchas" — this bit MobileMenu once already. */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
            />
            <motion.div
              className="fixed inset-y-0 left-0 z-40 flex w-72 flex-col gap-1 overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-5"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mb-3 flex items-center justify-between">
                <Link to="/" onClick={() => setDrawerOpen(false)} className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
                  <img src="/logo/agri_logo.png" alt="AgriLink" className="h-8 w-8 rounded-lg object-cover" />
                  AgriLink
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="grid h-9 w-9 place-items-center rounded-full bg-[var(--overlay-8)] text-[var(--color-text-primary)]"
                  aria-label={t("common.closeMenu")}
                >
                  <X size={16} />
                </button>
              </div>

              {user ? (
                <Link
                  to="/profile"
                  onClick={() => setDrawerOpen(false)}
                  className="mb-4 flex items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--overlay-3)] p-3 transition-colors hover:border-[var(--color-border-hover)]"
                >
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--color-brand-500)] text-sm font-semibold text-[var(--color-on-brand)]">
                    {user.name?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">{user.name}</p>
                    <p className="truncate text-xs text-[var(--color-text-muted)]">{formatPhone(user.phone)}</p>
                  </div>
                  <ChevronRight size={16} className="shrink-0 text-[var(--color-text-muted)]" />
                </Link>
              ) : (
                <div className="mb-4 rounded-2xl border border-[var(--color-border)] bg-[var(--overlay-3)] p-4">
                  <p className="text-sm font-semibold text-[var(--color-text-primary)]">{t("store.drawer.welcomeTitle")}</p>
                  <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{t("store.drawer.welcomeBody")}</p>
                  <Link to="/login" onClick={() => setDrawerOpen(false)} className={`${buttonClass("primary", "sm")} mt-3 w-full`}>
                    {t("store.drawer.loginCta")}
                  </Link>
                </div>
              )}

              <p className="mb-1 mt-1 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                {t("store.drawer.shopByCategory")}
              </p>
              <div className="mb-2 grid grid-cols-2 gap-1">
                {categories.map((c) => (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => handleCategoryClick(c.slug)}
                    className="rounded-lg px-3 py-2 text-left text-sm text-[var(--color-text-secondary)] hover:bg-[var(--overlay-5)] hover:text-[var(--color-text-primary)]"
                  >
                    {tc(c, "name")}
                  </button>
                ))}
              </div>

              {/* Account-specific nav only exists once there's an account to
                  navigate — a logged-out visitor tapping "Your Orders" would
                  just bounce straight back to /login, which reads as broken
                  rather than gated. */}
              {user && (
                <>
                  <div className="my-2 border-t border-[var(--color-border)]" />
                  <p className="mb-1 mt-1 text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
                    {t("store.drawer.myAccount")}
                  </p>
                  {DRAWER_LINKS.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--overlay-5)] hover:text-[var(--color-text-primary)]"
                    >
                      <item.icon size={18} className="shrink-0" /> {t(item.labelKey)}
                    </Link>
                  ))}
                </>
              )}

              <div className="my-2 border-t border-[var(--color-border)]" />

              {/* Label above the control rather than beside it like the theme
                  row below: four chips two-across don't fit in what's left of
                  a w-72 drawer next to a label. Selecting does NOT close the
                  drawer — the surrounding copy re-rendering in the new
                  language is the confirmation that it worked, and a mis-tap
                  is one more tap to fix instead of a reopen. */}
              <div className="rounded-xl px-3 py-2.5">
                <span className="text-sm font-medium text-[var(--color-text-secondary)]">{t("language.name")}</span>
                <div className="mt-2">
                  <LanguageChoiceGrid />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl px-3 py-2.5">
                <span className="text-sm font-medium text-[var(--color-text-secondary)]">{t("common.theme")}</span>
                <ThemeSelect />
              </div>

              {user && (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--color-danger)] transition-colors hover:bg-[var(--color-danger-soft)]"
                >
                  <LogOut size={18} /> {t("common.logout")}
                </button>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Full-page search takeover — also a sibling of <header>, same
          backdrop-blur containing-block reasoning as the drawer above. */}
      <AnimatePresence>
        {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} initialQuery={searchParams.get("q") || ""} />}
      </AnimatePresence>
    </div>
  )
}
