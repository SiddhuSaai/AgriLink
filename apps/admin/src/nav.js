import { LayoutDashboard, Users, PackageSearch, BookOpen, Shapes, Image, Ticket } from "lucide-react"

// `labelKey`, not `label` — a module-level constant array can't call a hook,
// so the string is resolved with t() at render time by AppShell's NavItem.
// See CLAUDE.md; the farmer nav file follows the same contract.
export const NAV_ITEMS = [
  { to: "/app", labelKey: "nav.dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/farmers", labelKey: "nav.farmers", icon: Users },
  { to: "/app/products", labelKey: "nav.listings", icon: PackageSearch },
  // The product taxonomy every seller picks from — admin-owned, see
  // models/Category.js for why it stopped being a hardcoded enum.
  { to: "/app/categories", labelKey: "nav.categories", icon: Shapes },
  // The storefront hero carousel — image-only marketing slides, optionally
  // linked to one listing. See models/Banner.js.
  { to: "/app/banners", labelKey: "nav.banners", icon: Image },
  // Promo codes — validated for real against the order total at apply time
  // and again at checkout, never a client-side-only trick. See models/Coupon.js.
  { to: "/app/coupons", labelKey: "nav.coupons", icon: Ticket },
  // The Farming Assistant's shared knowledge base. Admin-only by design —
  // farmers/buyers have no upload surface anywhere, because every user's
  // assistant retrieves from this one curated corpus.
  { to: "/app/knowledge", labelKey: "nav.knowledgeBase", icon: BookOpen },
]

// Deliberately no Settings entry: the shared Settings page's "delete account"
// flow would cascade-delete every Document/Chunk owned by the admin user —
// and seed.js seeds the entire shared farming knowledge base under the admin
// account, so that control would be a one-click way to wipe the Farming
// Assistant's knowledge base for every farmer/buyer. Not worth the risk for
// a "rename yourself" feature. No Assistant/Search Playground either — this
// app is an internal ops tool, not a marketplace persona.
export const SECONDARY_ITEMS = []
