import { LayoutDashboard, Package, ClipboardList, Sprout, Search, Settings } from "lucide-react"

// `labelKey`, not `label` — a module-level constant array can't call a hook,
// so the string is resolved with t() at render time by AppShell's NavItem.
// See CLAUDE.md; the buyer/admin nav files follow the same contract.
export const NAV_ITEMS = [
  { to: "/app", labelKey: "nav.dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/my-products", labelKey: "nav.products", icon: Package },
  { to: "/app/farmer-orders", labelKey: "nav.orders", icon: ClipboardList },
  { to: "/app/assistant", labelKey: "nav.assistant", icon: Sprout },
]

export const SECONDARY_ITEMS = [
  { to: "/app/search", labelKey: "nav.searchPlayground", icon: Search },
  { to: "/app/settings", labelKey: "nav.settings", icon: Settings },
]
