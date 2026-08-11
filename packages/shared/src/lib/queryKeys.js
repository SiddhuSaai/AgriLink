// Every cache key in the product, defined in one place.
//
// Invalidation is prefix-based (see queryCache.js), so the key strings are an
// API between a mutation over here and a list rendered over there. Building
// them inline at each call site would mean a farmer's "create listing" button
// and the buyer storefront's browse list silently disagreeing about the
// spelling of "products" — the failure mode being a stale grid with no error
// anywhere. Keys live here so that mismatch is a missing export, not a bug.
//
// Convention: `resource:scope:serialisedArgs`. The first segment is what
// mutations invalidate on; anything after it narrows.

// Stable across key order — `{q, category}` and `{category, q}` are the same
// query and must not produce two cache entries (and therefore two requests).
// Empty/absent values are dropped so `{q: ""}` matches `{}`, which is exactly
// what the storefront's "cleared the search box" state looks like.
function args(obj = {}) {
  const clean = Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .sort(([a], [b]) => a.localeCompare(b))
  if (clean.length === 0) return "all"
  return JSON.stringify(Object.fromEntries(clean))
}

export const qk = {
  // --- Public marketplace -------------------------------------------------
  products: "products",
  productList: (filters) => `products:list:${args(filters)}`,
  productDetail: (id) => `products:detail:${id}`,
  myProducts: () => "products:mine",
  // Nested under `products` on purpose rather than given a `search:` prefix of
  // its own: a search result IS a product query, so every write that
  // invalidates product lists has to invalidate cached searches in the same
  // breath. Putting it under the same prefix means that happens for free
  // instead of depending on someone remembering to add a second key at each
  // of the eight mutation sites.
  productSearch: (q) => `products:search:${q}`,

  // --- Admin-managed content ---------------------------------------------
  categories: "categories",
  categoryList: () => "categories:list",
  adminCategories: () => "categories:admin",

  banners: "banners",
  bannerList: () => "banners:list",
  adminBanners: () => "banners:admin",

  // No public list — a coupon code is typed by the buyer, never browsed (see
  // coupons.controller.js). This is the only key the resource needs.
  adminCoupons: () => "coupons:admin",

  // --- Buyer account ------------------------------------------------------
  cart: "cart",
  cartRoot: () => "cart:root",

  addresses: "addresses",
  addressList: () => "addresses:list",

  orders: "orders",
  orderList: () => "orders:list",

  offers: "offers",
  offerList: () => "offers:list",

  reviews: "reviews",
  reviewList: (productId) => `reviews:product:${productId}`,

  // --- Dashboards ---------------------------------------------------------
  // Aggregations derived from products + orders, so almost every write in the
  // app makes one of these stale. Cheap to recompute, expensive to be wrong.
  stats: "stats",
  dashboardStats: () => "stats:dashboard",
  adminStats: () => "stats:admin",

  // --- Admin panel --------------------------------------------------------
  // Keyed by the tab argument: the status/role tabs are separate lists, and
  // sharing one entry between them would render the previous tab's rows under
  // the newly-selected tab's heading.
  adminUsers: "adminUsers",
  adminUserList: (role) => `adminUsers:list:${role || "all"}`,

  adminProducts: "adminProducts",
  adminProductList: (status) => `adminProducts:list:${status || "all"}`,

  // --- Farming Assistant knowledge base -----------------------------------
  documents: "documents",
  documentList: () => "documents:list",

  conversations: "conversations",
  conversationList: () => "conversations:list",
  conversationMessages: (id) => `conversations:messages:${id}`,
}

// How long each resource stays fresh before a background revalidation. These
// are the numbers that decide whether coming back to a page feels instant, so
// each one is a judgement about how bad it is to show a value a few seconds
// old — not a uniform default.
export const STALE = {
  // Admin edits these rarely and they're on nearly every screen. The old
  // hand-rolled caches in useCategories/useBanners never expired at all, so
  // even five minutes is stricter than what shipped before.
  categories: 5 * 60_000,
  banners: 5 * 60_000,

  // Long enough to make back-navigation from a product page instant, short
  // enough that a price or stock change shows up well within a demo.
  productList: 60_000,
  productDetail: 60_000,

  // Three round trips per run (vector + text + hybrid, in parallel), and the
  // Search Playground is a demo surface where the same query gets typed
  // repeatedly. Worth holding onto for longer than a normal list.
  search: 5 * 60_000,

  // The farmer is actively editing these, so their own view of them should
  // track closely.
  myProducts: 15_000,

  // Money and stock. Revalidate aggressively; the cache here is about not
  // re-showing a skeleton, not about avoiding the request.
  cart: 10_000,
  orders: 15_000,
  offers: 15_000,

  addresses: 60_000,
  reviews: 60_000,
  stats: 30_000,
  adminLists: 20_000,

  // Ingestion flips status in the background, and AdminKnowledge polls while
  // anything is still processing. A stale window longer than that poll would
  // make the poll a no-op and freeze the badge on "Processing".
  documents: 1_000,
  conversations: 15_000,
}
