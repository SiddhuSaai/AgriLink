import { useState } from "react"
import { NavLink, Link, useNavigate } from "react-router-dom"
import {
  LayoutDashboard,
  ShoppingBasket,
  ShoppingCart,
  Package,
  ClipboardList,
  Sprout,
  Users,
  PackageSearch,
  Search,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react"
import { AnimatePresence, motion } from "framer-motion"
import { useAuth } from "../../context/AuthContext.jsx"
import { ThemeToggle } from "../ui/ThemeToggle.jsx"

// Each role gets its own primary nav — a buyer's cart and a farmer's product
// CRUD have nothing to do with each other, so this isn't "one nav with extra
// items for some roles," it's three genuinely different navs. "/app" is
// intentionally each role's first item — see App.jsx's <Home> router.
const NAV_ITEMS_BY_ROLE = {
  buyer: [
    { to: "/app", label: "Marketplace", icon: ShoppingBasket, end: true },
    { to: "/app/cart", label: "Cart", icon: ShoppingCart },
    { to: "/app/orders", label: "Orders", icon: Package },
    { to: "/app/assistant", label: "Assistant", icon: Sprout },
  ],
  farmer: [
    { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/app/my-products", label: "Products", icon: Package },
    { to: "/app/farmer-orders", label: "Orders", icon: ClipboardList },
    { to: "/app/assistant", label: "Assistant", icon: Sprout },
  ],
  admin: [
    { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/app/admin/farmers", label: "Farmers", icon: Users },
    { to: "/app/admin/products", label: "Listings", icon: PackageSearch },
  ],
}

const SECONDARY_ITEMS = [
  { to: "/app/search", label: "Search Playground", icon: Search },
  { to: "/app/settings", label: "Settings", icon: Settings },
]

// Same component powers three different responsive states: the icon-only
// tablet rail, the full desktop sidebar, and the mobile drawer — forceLabel
// exists because the drawer is a conditionally-rendered subtree (not just
// CSS-hidden), so it can't rely on the sidebar's md/lg breakpoint classes.
function NavItem({ item, forceLabel = false }) {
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
      <span className={forceLabel ? "inline" : "hidden lg:inline"}>{item.label}</span>
    </NavLink>
  )
}

export function AppShell({ title, children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const navItems = NAV_ITEMS_BY_ROLE[user?.role] || []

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
          <span className="hidden lg:inline">AgriLink</span>
        </Link>

        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => (
            <NavItem key={item.to} item={item} />
          ))}
          <div className="my-2 border-t border-[var(--color-border)]" />
          {SECONDARY_ITEMS.map((item) => (
            <NavItem key={item.to} item={item} />
          ))}
        </nav>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--overlay-5)] hover:text-[var(--color-danger)] lg:justify-start"
        >
          <LogOut size={18} className="shrink-0" />
          <span className="hidden lg:inline">Log out</span>
        </button>
      </aside>

      <div className="md:pl-20 lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-bg-primary)]/80 px-4 backdrop-blur-lg sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-lg text-[var(--color-text-primary)] md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <h1 className="text-lg font-semibold text-[var(--color-text-primary)]">{title}</h1>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/app/settings"
              className="hidden items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-[var(--overlay-5)] sm:flex"
              title="Account settings"
            >
              <div className="grid h-8 w-8 place-items-center rounded-full bg-[var(--color-brand-500)] text-xs font-semibold text-[var(--color-on-brand)]">
                {user?.name?.[0]?.toUpperCase() || "?"}
              </div>
              <span className="max-w-[10rem] truncate text-sm text-[var(--color-text-secondary)]">{user?.name}</span>
            </Link>
          </div>
        </header>

        <main className="p-4 pb-24 sm:p-6 md:pb-6">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--color-border)] bg-[var(--color-bg-secondary)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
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
            {item.label}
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
                  aria-label="Close menu"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="mb-4 truncate text-xs text-[var(--color-text-muted)]">{user?.email}</p>

              {navItems.map((item) => (
                <NavItem key={item.to} item={item} forceLabel />
              ))}
              <div className="my-2 border-t border-[var(--color-border)]" />
              {SECONDARY_ITEMS.map((item) => (
                <NavItem key={item.to} item={item} forceLabel />
              ))}

              <button
                type="button"
                onClick={handleLogout}
                className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--color-danger)] transition-colors hover:bg-[var(--color-danger-soft)]"
              >
                <LogOut size={18} />
                Log out
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
