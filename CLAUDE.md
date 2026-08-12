# AgriLink — MongoDB Tech-Odyssey Hackathon Project

DSCE (Dhanalakshmi Srinivasan College of Engineering) x SmartBridge, MongoDB-sponsored AI hackathon. **Problem statement is published — scope is locked.** This file is now the product spec, not a placeholder.

## Event facts

- **Start:** 2026-08-11, 2:30 PM IST
- **End:** 2026-08-12, 9:00 AM IST (~18.5 hours)
- Cash prizes: 1st ₹30K, 2nd ₹20K, 3rd ₹15K, consolation ₹5K each.
- Team of two: Saai Siddharth T (core development) and Jacab Welvin Antony.

## Problem statement (official — this is what's graded)

> **Title:** AgriLink – Farmer-to-Buyer Marketplace
>
> **Description:** AgriLink is a digital marketplace designed to revolutionize agricultural trade by connecting farmers directly with buyers, including retailers, wholesalers, and consumers. By eliminating intermediaries, the platform addresses challenges such as limited market access and lack of price transparency. Key functionalities include product listing management for farmers, an intuitive buyer dashboard for browsing and order management, secure JWT authentication with role-based access control, and marketplace analytics for performance tracking.
>
> **Expected Solutions:** MERN stack for a responsive frontend and scalable backend, integrated with image management and cloud hosting. Direct peer-to-peer transactions, inventory tracking, and a verification system for products and users. Revenue streams (subscriptions, commission) for sustainability.
>
> **Technologies & Tools (the actual checklist):** Authentication, Role-Based Access, CRUD, Search & Filters, File Uploads.

**Important:** the official brief does not require AI anywhere. The two AI features below are the differentiator on top of a solid required feature set, not a substitute for it — don't let AI polish crowd out getting Auth/RBAC/CRUD/Search/Uploads genuinely solid. Note the product is titled **"AgriLink"**, not "AgriLink AI" — that's the name used everywhere (repo, UI, submission).

## Hard constraints (non-negotiable)

1. **Stack is MERN only** — MongoDB, Express, React, Node. No Next.js, no other frameworks, no other databases.
2. **Maximize MongoDB Atlas features.** Judges are from MongoDB — "one database, everything" beyond CRUD is the biggest differentiator. See feature checklist below.
3. **UI/UX must be genuinely polished**, fully responsive across mobile / tablet / desktop.
4. **End-to-end**: real auth, real persistence, real working features — not a mockup.
5. Must run on a **free MongoDB Atlas cluster (M0)**.
6. **Role-based access control (farmer/buyer/admin) + an admin panel, with full CRUD on every core resource.** See the dedicated section below.
7. **Three separate frontend apps, one shared backend.** Mid-event pivot (2026-08-11) — see "Multi-app architecture" below. Farmer, buyer, and admin each get their own deployable app; the database and Express API stay singular.
8. **Phone (+91) + OTP login for farmer/buyer.** No real SMS provider — reliability-over-realism, same reasoning as constraint 9 below. The OTP is *not* a constant compared in source: `server/src/models/OtpToken.js` issues a real, hashed, single-use code into MongoDB behind a **TTL index**, with attempt limiting. `OTP_DEMO_MODE=true` (default) pins it to `OTP_DEMO_CODE` and returns it to the client so the login screen can display it and a tester is never stuck; `OTP_DEMO_MODE=false` generates a genuinely random code that only reaches the server log — the exact seam a Twilio/MSG91 `send()` slots into. Admin keeps email+password (bootstrap-only, never self-registered, not part of this requirement).
9. **AI features run 100% locally, no external API key.** Explicit team decision: reliability over generative flourish — nothing that can be rate-limited, cost money, or go down mid-demo. Local embeddings already had zero API dependency; the change is making the LLM-generation stub (`server/src/lib/llm.js`) the *permanent primary path*, not a fallback. The pluggable Gemini path stays in the code (costs nothing to leave), but it is not part of the demoed/relied-on flow. The Fair Price Negotiator (below) follows the same rule — it's real MongoDB aggregation, not a model call.
10. **No seed/demo data anywhere.** Explicit user call (2026-08-11): the platform starts genuinely empty and everything is created through the UI by real accounts. `seed.js` is deleted, not disabled — don't reintroduce it. The single admin account is bootstrapped from `server/.env` (`ADMIN_EMAIL`/`ADMIN_PASSWORD`) via `scripts/bootstrapAdmin.js`, and the Farming Assistant's knowledge base is curated by the admin **through the admin app** (`apps/admin/src/pages/AdminKnowledge.jsx`), not from a source-code array. `npm run reset-db` returns the platform to empty at any time.
12. **Four languages everywhere: English, Tamil, Hindi, Telugu.** Added 2026-08-12. Not a settings-page nicety — the target user in a tier-2/tier-3 district often cannot read English, so an English-only app is one they cannot transact in. Every UI string in all three apps AND all farmer/admin-authored content (product titles, descriptions, pack labels, category names) is available in all four. English stays the source language and the fallback. Content translation is a local glossary at write time, **not** a translation API — same constraint as #9, for the same reason. See "Multilingual" below before touching any user-visible string.
11. **Fewer features, all of them fully working end-to-end.** Explicit team call after seeing the full spec — cut Wishlist and a standalone Notifications inbox (neither is in the official checklist; the change-stream live feed already covers "real-time" in spirit). Don't add them back without discussing first.

## Locked MVP scope

**Roles:** `farmer`, `buyer`, `admin` (`User.role` — replaces the old generic `user`/`admin` enum).

**New entities** (beyond the existing Document/Chunk/Conversation/Message/Event chassis):
- **Category** (added 2026-08-12) — admin-managed taxonomy: name, unique `slug`, description, `image` (GridFS), fallback lucide `icon` name, `sortOrder`, `active`. Replaces the old hardcoded 7-value enum that lived in *both* the server model and `packages/shared/src/lib/constants.js` — adding a category used to be a code change plus a redeploy. Full CRUD at `/api/categories` (public read, admin write). Deleting one that products still reference is **refused** (409, with the count) and deactivation offered instead, so listings can't be orphaned behind a dangling ref. Renaming cascades `categoryName` onto every product via one `updateMany`.
- **Product** — owner (farmer), title, description, **`category` (ObjectId → Category) + `categoryName` (denormalized string)** — both are needed and neither is redundant: the ref gives referential integrity, the string is what Atlas Search indexes and the embedding consumes (Atlas Search cannot follow a join). **`variants[]`** — the unit of sale: `{label, price, mrp?, quantity}`, each with its own `_id`, so "Carrot 1 kg ₹50" and "Carrot 2 kg ₹90, 10% off" are separate things to buy with separate inventory. **`price`/`mrp`/`unit`/`quantity` on the parent are a denormalized rollup of the *cheapest* variant** (total stock for `quantity`), recomputed by `syncVariantRollup()` on every write — they exist purely so browse/filter/sort and the `$vectorSearch` pre-filter keep working against indexable top-level scalars instead of an `$elemMatch`. Never assign them by hand. `mrp` is only ever stored when strictly greater than that variant's `price` (a strikethrough that isn't a real saving is a dark pattern, rejected server-side). Max 6 variants, max 6 images (GridFS ids), status (`pending`/`verified`/`rejected` — admin verification gate; `rejected` is the only one that actually hides it from the marketplace, so a farmer's listing is never blocked waiting on admin review), embedding (own vector index for search), ratingAvg/ratingCount (denormalized off Review writes), plus **Crop Passport fields** — see below.
- **Cart** — one per buyer, `items: [{product, quantity}]`.
- **Order** — buyer, farmer, `items: [{product, title, price, quantity}]` (title/price **snapshotted at order time** — a later product edit must never retroactively change a past order), status (`pending → accepted → packed → out_for_delivery → delivered`, or `rejected`), deliveryAddress, totalAmount. Checkout splits a multi-farmer cart into **one Order per farmer** — a farmer only ever sees orders for their own products, never bundled with another farmer's items. An offer-derived order (see Fair Price below) starts at `accepted` instead of `pending` — the farmer already made that call by accepting the offer.
- **Review** — product, buyer, order (buyer must have actually received that order — reviews aren't free-floating), rating (1–5), comment.
- **Offer** — the Fair Price Negotiator's record: product, buyer, farmer, offeredPrice, quantity, deliveryAddress (collected here since there's no separate checkout step for an accepted offer), fairPrice + reasoning (computed once at creation, snapshotted — see below), status (`pending`/`accepted`/`rejected`).
- **Banner** (added 2026-08-12) — admin-managed storefront marketing slides: `image` (GridFS, required), `product` (ObjectId ref, optional — a banner can be pure image-only marketing with nowhere to click), `sortOrder`, `active`. See "Marketing banners" below.

**Cut for MVP** (explicit, not an oversight): Wishlist, standalone Notifications collection/inbox, real payment processing (checkout creates a real `Order` document — a real database transaction — but no money actually moves; commission/subscription revenue is a demo-narrative line, not code). **No longer cut, un-cut 2026-08-12**: buyer address book (`User.addresses`, see "Buyer storefront redesign" below) — was originally scoped out, then explicitly requested back. `farmVillage` on Product stays a per-listing display string, not geocoded data — that part of the original cut still stands; see Crop Passport below.

### AI features (all local, zero API key)

1. **Smart Search & Filters** — satisfies the official "Search & Filters" checklist item directly, not a bonus feature bolted on. Two mechanisms, both real, working together: (a) explicit category + price-range filters as plain Mongo query filters — reliable, predictable; (b) hybrid vector+text search (own `Product.embedding` + vector/text indexes, same reciprocal-rank-fusion pattern as the existing chassis) for natural-language queries like "organic tomatoes." Vector search does not understand numeric constraints ("under ₹100") — that's what the price filter is for, don't rely on embeddings for it. The embedding text now also folds in the Crop Passport's irrigation/fertilizer/pesticide fields (`productSearch.js`), so "organic" or "pesticide-free" queries get real signal from structured data, not just free-text description matches.
2. **AI Farming Assistant** — architecturally the existing Document/Chunk/RAG/chat pipeline, unchanged, repointed at a **shared, admin/seed-curated knowledge base** instead of per-user uploaded documents. This is a real design change from the original chassis: the old Document feature was owner-scoped (each user's own uploads); farming advice needs to be the same shared knowledge for everyone, so retrieval for this assistant does **not** filter by `owner`. Regular farmers/buyers get no "upload a document" UI in AgriLink — that surface is cut. The knowledge base is curated **by the admin, through the admin app** (`apps/admin/src/pages/AdminKnowledge.jsx` → `useDocuments` → the already-admin-gated `/api/documents` routes): write an article inline or upload a .txt/.md/.pdf, and it's chunked, embedded locally and vector-indexed in the background with a live Processing → Ready status. Not seeded from source. The old chassis's Search.jsx (vector vs. text vs. hybrid side-by-side) is repurposed as a small technical-flex "Search Playground" for the pitch, separate from the real Marketplace browse page which just uses hybrid search transparently.
3. **AI Fair Price Negotiator** (added 2026-08-11, user's top pick after reviewing the build) — a buyer proposes a price + quantity on a listing; the server computes a "fair price" suggestion and a plain-language explanation, shown to the buyer immediately and to the farmer when they review the offer. **Deliberately not a generative-model call** — same philosophy as `llm.js`: real MongoDB aggregation (`$avg` over verified listings, same category — and separately, same farmer — excluding the listing itself) blended with the listed price, plus a bulk-quantity heuristic (requesting ≥20% of current stock → 5% suggested discount), turned into prose by a deterministic template (`server/src/lib/fairPrice.js`). **"Seasonal demand" and "distance to buyer" were considered and dropped**, not faked — neither has real data behind it in this MVP (no time-series order volume, no farm/buyer geolocation), and claiming to factor them in without that data is exactly the kind of thing that falls apart under a judge's follow-up question. When there aren't at least 2 comparable listings, the reasoning says so explicitly ("not enough comparable listings yet") instead of projecting false confidence — this is the load-bearing design choice that makes the feature honest. Since there's no seed data, a live demo needs the farmer to have listed **at least 3 products in one category** before the category/farmer-average signals have anything to say — otherwise the reasoning correctly falls back to the bulk-quantity heuristic and/or "not enough comparable listings yet". Worth setting up before demoing this. Accepting an offer creates a real `Order` (skips buyer checkout — the offer already collected a delivery address) and decrements stock exactly like a normal purchase.
4. **Crop Passport** (added 2026-08-11; location split into discrete fields 2026-08-12) — per-listing provenance shown on the buyer product page. Location is **`farmName` / `village` / `district` / `state` as separate fields**, not one free-text blob, so the buyer page renders a real labelled provenance table and the seller form can validate each part. `farmVillage` still exists but is now **derived** (`village, district, state`) on every write — that's the field the Atlas Search text index and the embedding already reference, so splitting the inputs needed no reindexing and no new search-side code. Plus harvest date, irrigation method, fertilizer used, pesticide status, `certification`, `shelfLifeDays`, `storageAdvice`, and a **freshness label computed at render time** from harvestDate (never stored, so it's never stale). Not AI, not trying to be — just richer, honestly farmer-entered structured fields on the same `Product` document, which is itself the pitch ("one database, everything" extends to this too). Required on product creation, not optional — a flagship transparency feature is only meaningful if every listing actually has one.

## MongoDB Atlas feature checklist (the actual differentiator)

| Feature | Where | Status |
|---|---|---|
| Atlas Vector Search (`$vectorSearch`) | `products.product_vector_index` + `chunks.vector_index` | **live, verified** |
| Atlas Search (`$search`, full-text) | `products.product_text_index` (fuzzy, maxEdits 1) | **live, verified** |
| **Hybrid search** (vector + text, RRF) | Marketplace search, Farming Assistant | **live** — say "one database, everything" explicitly in the demo |
| GridFS | Product images, uploaded KB files, category + banner images | **live** — byte-identical round trip asserted in `e2e.js` |
| Change Streams → SSE | live order-status updates, farmer offer feed | **live** |
| Aggregation pipeline (`$facet`) | Farmer sales dashboard, admin platform stats | **live** |
| Multi-document **transactions** | checkout + offer-accept (order create, stock decrement, cart clear) | **live** — added 2026-08-12 |
| **TTL index** | `otptokens.expiresAt` — self-expiring login codes | **live** — added 2026-08-12 |
| Aggregation pipeline (`$avg`/`$group`/`$unwind`) | AI Fair Price Negotiator — comparables drawn from other listings' **variants**, so the average is over genuinely comparable units of sale | shipped 2026-08-11, variant-aware 2026-08-12 |
| Positional array updates (`$[v]` + `arrayFilters`) | per-variant stock moves, guarded by `$elemMatch` as a compare-and-set so two buyers can't oversell the last unit | **live** — added 2026-08-12 |
| Multilingual Atlas Search (`i18n.{ta,hi,te}.*` mapped into `product_text_index`) | Tamil/Hindi/Telugu keyword search over stored translations | **live** — added 2026-08-12, **costs no extra index slot** |
| Time-series / `$graphLookup` / Atlas Triggers | — | not needed for this problem's shape, don't force them in |

## Role-based access + admin panel

`User.role` enum: `["farmer","buyer","admin"]`. Admin is **not self-registerable** — `auth.controller.js` rejects `role: "admin"` on `/register` regardless of what a raw API call sends; the only way one exists is `scripts/bootstrapAdmin.js` reading `server/.env`.

1. `requireRole(...roles)` middleware in `server/src/middleware/auth.js`, composed after `requireAuth`, looking the role up from the DB each request (not a JWT claim — tokens live 7 days).
2. Admin routes physically separate under `/api/admin/*`, every one gated by `requireRole("admin")` — never reuse a user-facing route by just dropping the `owner` filter.
3. Admin capabilities: list/verify farmers, list/moderate/remove products (sets `status: "rejected"`, doesn't hard-delete — keeps the record for the audit trail), platform-wide `$facet` stats (unscoped, across all users).
4. Since the admin app (see "Multi-app architecture" below) is its own role-fixed frontend, there's no client-side `AdminRoute`/role-branching left — every page in `apps/admin` is inherently admin-only, gated by `ProtectedRoute roles={["admin"]}`.
5. `npm run bootstrap:admin` creates exactly one admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` in `server/.env`. It's idempotent — re-run to rotate the password. No demo farmers/buyers exist; those are created by signing up in the apps.

## Authentication: phone + OTP (farmer/buyer), email + password (admin)

Farmer and buyer apps authenticate by **Indian mobile number + OTP**, not email/password — matches how the target demographic actually signs up for services, and removes the friction of managing a password. The OTP mechanism is real (`models/OtpToken.js`): a sha256-hashed, single-use code with a **TTL index** on `expiresAt`, a 5-attempt lockout, and re-issue-invalidates-the-previous semantics. What's stubbed is only the *delivery* — there's no SMS provider, so in demo mode the code is pinned to `OTP_DEMO_CODE` and echoed back on `check-phone` for the login screen to display ("Demo mode — use 123456"), rather than leaving a tester stuck. Resend calls `check-phone` again and genuinely issues a new code.

**Flow (`server/src/controllers/auth.controller.js`, `packages/shared/src/pages/PhoneAuth.jsx`):**
1. `POST /api/auth/check-phone` `{phone, role}` — normalizes to `+91XXXXXXXXXX`, looks up the number. Returns `{status: "new"}` (show name + OTP fields), `{status: "existing"}` (show OTP field only), or `{status: "role_mismatch", actualRole}` (number belongs to the other app's role — surfaced as an inline error, never silently treated as "new").
2. `POST /api/auth/register` `{phone, name, role, otp}` — role must be `farmer` or `buyer` (admin is never accepted here, enforced server-side regardless of what a raw API call sends).
3. `POST /api/auth/login` — branches on payload shape: `{phone, otp}` for farmer/buyer, `{email, password}` for admin. Same endpoint, same REST surface row, two credential shapes.

`User.phone` and `User.email` are both schema-optional with a **sparse unique index** each (`server/src/models/User.js`) — farmer/buyer docs only ever populate `phone`, the admin doc only ever populates `email`/`passwordHash`, and a sparse index means many docs with the field `undefined` don't collide on uniqueness.

## Multi-app architecture (mid-event pivot, 2026-08-11)

Originally one client app with role-branching nav. Pivoted to **three independently deployable frontends sharing one backend** — each persona (farmer/buyer/admin) gets an app built only for their job, and each can deploy to its own Vercel project. The database and Express API are **not** split — one MongoDB Atlas cluster, one API, three CORS-allowed origins (`server/src/config/env.js` parses `CLIENT_ORIGIN` as a comma-separated list).

Shared code (design system, hooks, lib, layout, a handful of verbatim-identical pages) lives in `packages/shared/src` and is **not** an installed npm package — each app's `vite.config.js` aliases `@shared` straight at that source directory (`resolve.alias`). This sidesteps the usual npm-workspace-package pitfalls with Vite (JSX-in-node_modules, Fast Refresh not covering linked packages) at the cost of needing each app's `tailwind.config.js` to also list `../../packages/shared/src/**/*.{js,jsx}` in `content` — otherwise shared components' Tailwind classes get silently purged from the **production** build only (dev mode's on-demand JIT scan hides the gap; `vite build`'s full content scan doesn't).

Per-app nav (which sidebar items, whether there's a persona badge, whether the topbar avatar even links anywhere) is supplied once at each app's root via `NavConfigProvider` (`packages/shared/src/context/NavConfigContext.jsx`) rather than threaded as props through every page — that's what lets pages reused verbatim across apps (`Assistant.jsx`, `SearchPlayground.jsx`, `Settings.jsx`) keep calling plain `<AppShell title="...">` without knowing which app they're running in. The admin app passes `settingsPath={null}`: it has no Settings route on purpose (see Known gotchas).

## Buyer storefront redesign (2026-08-11)

The buyer app was rebuilt from a login-gated dashboard into a real, publicly-browsable ecommerce storefront — Flipkart/Amazon-shaped navigation, not the shared `AppShell` sidebar pattern the other two apps use.

- **No marketing Landing page.** `apps/buyer` has no `Landing.jsx` — `"/"` **is** the marketplace, real product data, no login wall. A logged-out visitor sees the exact same home page a logged-in buyer does.
- **Gated at the point of action, not behind a route.** Browsing (`/`, `/products/:id`) is fully public — the backend routes already had no `requireAuth`, so this needed zero server changes. Account-specific actions (Add to Cart, Make an Offer, and everything under `/cart`, `/checkout`, `/orders`) redirect a logged-out visitor to `/login` at the moment they're used. `useCart`/`useOrders`/`useOffers` all accept an `enabled` flag so they skip their auto-fetch-on-mount entirely for an anonymous visitor instead of firing a request that would just 401.
- **`StoreShell` (`apps/buyer/src/components/StoreShell.jsx`), not the shared `AppShell`.** A shopper needs ecommerce-app chrome (sticky single-row top bar: hamburger, logo, search icon, cart badge — plus a full-page search takeover on tap — slide-out drawer), not the dashboard-sidebar chrome `AppShell` gives farmer/admin. **No mobile bottom nav** — considered and deliberately dropped: everything it would carry (Home/Cart/Orders/Account) is already one tap away via the header (cart) or drawer (everything else), and a persistent bottom bar just ate screen height on every page for redundant navigation. Don't re-add one without a concrete reason the drawer + header aren't enough. **The buyer app no longer uses `AppShell` at all** — Assistant and Search Playground were cut for buyers (2026-08-12, explicit call: those are farmer-only features), which was the last thing routing through it here; every remaining buyer page uses `StoreShell`. `App.jsx` accordingly has no `NavConfigProvider`/`nav.js` — nothing left to configure a sidebar for.
- **Header is a single row on purpose** — hamburger, logo, search icon, cart icon, nothing else. Account identity, theme, and logout all live in the drawer instead (see below), keeping the header from accumulating icons as features grow.
- **`SearchOverlay` (`apps/buyer/src/components/SearchOverlay.jsx`)** — tapping the header's search icon opens a full-page takeover with a debounced (300ms) live product search-as-you-type, hitting the same `/api/products?q=` hybrid endpoint the results page uses, capped to 8 inline results + a "see all results" link into the full results grid. An empty query fires no request at all — deliberate, not an oversight.
- **Drawer shows different content logged-in vs logged-out**, not the same links with a redirect-to-login trap underneath. Logged out: a welcome/login prompt card + category grid + theme. Logged in: a tappable identity card (avatar, name, phone, links to `/profile`) + category grid + a "My account" section (currently just Your Orders — Profile is reachable from the identity card itself, no separate list entry needed) + theme + logout. The account-links section simply doesn't render for a logged-out visitor — tapping "Your Orders" only to get bounced straight back to `/login` reads as broken, not gated.
- **Theme control in the drawer is a `<select>` (Light/Dark text), not the icon sun/moon toggle button** used in the header elsewhere (`ThemeToggle`, shared) — the drawer has room for an explicit label. `ThemeSelect` (local to `StoreShell.jsx`) reads/writes the same `data-theme` attribute + `localStorage` key, just with different UI.
- **`Marketplace.jsx` is two modes on one page, driven by `useSearchParams`**, not two routes: no `q`/`category` in the URL renders the browsing home page (hero carousel, category rail, recently-viewed rail, per-category product rails); either param present renders a flat results grid instead. Bookmarkable/shareable, and lets `StoreShell`'s search (present on every page) drive navigation with no prop drilling.
- **`useRecentlyViewed` (`apps/buyer/src/hooks/useRecentlyViewed.js`)** — client-only, `localStorage`-backed (`agrilink.recentlyViewed`, cap 12, denormalized product snapshot). No backend model; works identically logged-in or logged-out, so a product viewed while anonymous still shows up after logging in.
- **`ProductCard` (shared, `packages/shared/src/components/marketplace/ProductCard.jsx`) is ~70% image / ~30% info on purpose** (2026-08-12) — category badge and rating are cut from the grid tile entirely (category's implied by the rail/section already; rating stays on the product page) so the lean footer (title, 2-line-clamped description, price, Add to Cart) doesn't force the card taller just to fit more rows. Status/discount badges are overlaid on the image as their own **solid, opaque** chips, not the shared `Badge` component's soft/tinted tones — a translucent tint can land on a light or busy patch of an arbitrary product photo and go unreadable; solid fill + shadow stays legible regardless. The Add to Cart button is a sibling of the card's `<Link>`, never nested inside it (a `<button>` inside an `<a>` is invalid HTML). `useCart(false)` here — the card only ever calls `addItem`, never reads `cart`, so it doesn't fetch the cart on mount on a page with dozens of cards; `useCart.js` broadcasts a `window` event on every mutation so StoreShell's header badge (a separate `useCart()` instance) stays in sync anyway. `ProductRail.jsx` cell width (`w-[calc(50vw-22px)]` on mobile) is tuned so two cards fill the row edge-to-edge with only a sliver of a third peeking in, not the default "1.5 cards + big gap" a naive `42vw` gives you.
- **`Profile.jsx` (2026-08-12) replaces the shared `Settings.jsx` for buyers** — renamed and rebuilt as a real ecommerce account page, not a farmer/admin-style settings form. `/settings` redirects to `/profile` for old links. Identity card (avatar, name, **phone shown read-only** — it's the login identity, changing it safely needs a re-verification flow that's out of scope here, so it's display-only rather than half-safely editable; name + email are the real editable fields), a Your Orders quick-link, and a full **address book** (`User.addresses`, embedded subdocuments — see `server/src/controllers/addresses.controller.js` and `packages/shared/src/hooks/useAddresses.js`): add/edit/delete plus an exclusive "set default" action, deleting the default address hands the flag to whatever's left so there's never a moment with addresses on file but none marked default. Edits happen in a **`BottomSheet`** (`apps/buyer/src/components/BottomSheet.jsx`) — a slide-up sheet, mobile-ecommerce-native, reused for both the edit-profile form and the add/edit-address form rather than inline editing or a plain centered modal. `PUT /api/auth/me` now also accepts `email` (reuses the same sparse-unique field admin login already has; `$unset` on empty rather than `$set` to `""`, so the sparse index stays meaningful).

## Product variants & admin-managed categories (2026-08-12)

Two structural changes to the product model, both requested explicitly.

**Pack sizes (`Product.variants[]`) are the unit of sale.** Price and stock live on the variant, not the product, because "Carrot 1 kg at ₹50" and "Carrot 2 kg at ₹90" are different things to buy with different inventory. Consequences that ripple outward and must be kept consistent:
- `Cart.items` is keyed by **(product, variantId)** — the same product legitimately appears twice at different pack sizes, so the product id alone is not a unique key for a cart line. Cart routes are `/items/:productId/:variantId`.
- `Order.items` snapshots `variantId` **and** `variantLabel` **and** `mrp`. The id is needed to return stock to the right variant on rejection; the label because a seller can rename or delete a pack size later and a past invoice must still say what was sold.
- Stock moves use `$inc` on `variants.$[v].quantity` **and** the parent's `quantity` rollup together, guarded by `$elemMatch: {_id, quantity: {$gte: n}}` — a compare-and-set, so two buyers racing for the last unit can't both succeed.
- `syncVariantRollup()` (in the model) is the *only* thing that writes `price`/`mrp`/`unit`/`quantity` on the parent. Setting them by hand desynchronises the storefront's price and in-stock filters from what's actually sellable.
- Adding to cart with **no** `variantId` resolves to the cheapest pack — that's the price the grid tile advertised, so it's what a quick-add button must buy.

**Categories are a collection, not an enum.** `Product.category` is an ObjectId ref plus a denormalized `categoryName`. Both are load-bearing: Atlas Search indexes fields on the document and cannot follow a join, so the *name* is what `product_text_index` maps and what the embedding text consumes; the *ref* is what makes renames cascade and deletes safe. The storefront filters by **slug** (`/?category=leafy-greens`) — readable and shareable — which `products.controller.js` resolves to an id before querying.

Migration for both lives in `scripts/migrate.js` (`npm run migrate`). It is idempotent and derives categories from the **distinct category strings actually present in the database**, not a hardcoded list — so the "no seeded data" rule still holds. A brand-new platform therefore has zero categories until an admin creates them (or clicks "Add starter set" on the admin Categories page, which is admin-initiated, not automatic). The seller product form says so plainly rather than rendering an empty dropdown that fails validation on submit.

## Marketing banners (2026-08-12)

The buyer home page's hero carousel became a real admin-managed feature instead of a hardcoded `SLIDES` array — same "no seeded data, admin creates everything through the UI" philosophy as Categories.

- **`Banner` is deliberately minimal**: an image and nothing else is required. `product` is optional — a banner can be pure seasonal/brand marketing with nothing to click through to, which is why it's a nullable ref rather than a required one. `server/src/controllers/banners.controller.js` validates an optional `product` id actually exists before saving, so a banner can never point at a dangling reference.
- **Image-only rendering, on purpose.** Unlike the old static slides (which carried an eyebrow/title/body/CTA button), an admin-created banner renders as *just the image* — `apps/buyer/src/components/HeroCarousel.jsx` puts no text, badge, or button overlay on top of it. Any "16% off" or "Shop now" messaging visible on a real banner is baked into the uploaded image itself, not rendered by the app — the admin is composing marketing creative, not filling in a template.
- **Every banner renders at the same fixed size regardless of the source image's own dimensions.** Both the admin's upload preview (`AdminBanners.jsx`) and the buyer-facing carousel share the same `aspect-[16/9]` box with `object-cover` (crop-to-fill, never stretch) — what the admin previews while uploading is exactly what a buyer sees, and a portrait or oddly-cropped source photo can't break the layout or push other page content down.
- **Click-through only when linked.** A banner with a `product` set is wrapped in a `<Link to="/products/:id">`; one without is a plain non-interactive `<div>` — no dead click target that silently does nothing.
- **Falls back to the original static marketing slides when zero banners exist yet.** `HeroCarousel` still carries the original 3-slide brand-palette `FALLBACK_SLIDES` array (gradient background, icon, title, CTA) so a fresh platform's home page never shows a blank hole before an admin has uploaded a single banner. The two render paths are mutually exclusive per visit (real banners *or* the fallback set, never mixed), so "fixed size" never has to reconcile a text-heavy fallback slide's own sizing against the image-only real-banner box.
- **`useBanners()` / `useAdminBanners()` (`packages/shared/src/hooks/useBanners.js`)** follow the exact same shared-cache + cross-instance-invalidation pattern as `useCategories.js`: a module-level cache so the storefront doesn't refetch on every mount, a `agrilink:banners-updated` `window` event dispatched on every admin write, every mounted `useBanners()` instance listens and refetches. Same reasoning as Categories: multiple independent hook instances don't otherwise share state.

## Multilingual: Tamil / Hindi / Telugu / English (2026-08-12)

The target user is a smallholder farmer or a small-town buyer in a tier-2/tier-3 district, and most of them do not read English comfortably. An English-only marketplace is not a marketplace those users can actually transact in, so **every string in all three apps and every piece of user-authored content is available in Tamil (தமிழ்), Hindi (हिन्दी), Telugu (తెలుగు) and English**. English is the source language everywhere — it's what sellers and admins type into the forms — and the fallback for anything a translation is missing.

There are **two separate translation problems** here and conflating them is the main way this goes wrong:

**1. UI chrome — hand-written locale files.** `packages/shared/src/i18n/`, ~810 keys × 4 languages. Hand-rolled engine (`engine.js`), not react-i18next: the actual requirement is dotted-key lookup, `{placeholder}` interpolation, CLDR plurals and an English fallback, and `Intl.PluralRules` — a browser built-in — already does the hard half correctly for all four languages. A dependency would buy a large API surface and a second config format for about forty lines of code. All four bundles are **statically imported, not lazily fetched**: a dynamic import means the first paint after a language switch renders English and then snaps, which is exactly the jarring thing a user who can't read English is least equipped to sit through.

**2. User-authored CONTENT — a glossary, server-side, at write time.** A farmer types "Fresh nattu tomatoes, pesticide free" into the seller form in English. Translating the buttons around that listing and leaving the listing itself in English misses the entire point. So `server/src/lib/translate.js` applies a curated per-language agriculture/marketplace glossary (`server/src/i18n/glossary/{ta,hi,te}.js`, 600–670 entries each, ~250–290 of them multi-word phrases) **longest-phrase-first** over the source text, and stores the result on the document as an `i18n` sub-document. Deterministic, instant, offline, free per listing — the same reasoning that made the Fair Price Negotiator a MongoDB aggregation instead of a model call and `llm.js` a local composer. **There is no translation API here and there is not meant to be one** (constraint #9).

Key decisions, in the order they matter:

- **Unmatched words pass through in Latin script rather than being guessed at.** "Alphonso", a farm's own name, a brand — these code-mix into the translated string, which is both honest and what Indian shopping apps genuinely look like. `translationCoverage` (0–1, per language, stored on the Product) is surfaced to the seller as "N% auto-translated" rather than implying a clean translation happened — the same disclosure principle as the Fair Price Negotiator saying "not enough comparable listings yet" out loud.
- **The whole `i18n` bag ships to the client; the server does not filter by `Accept-Language`.** Switching language then re-renders instantly with no refetch and no loading flash, and the shared query cache stays language-agnostic instead of needing to be keyed by (and invalidated on) the active language. Costs a few hundred bytes per product.
- **Three categories of text, three different mechanisms — do not mix them up.** Free prose → the glossary (`useContentTranslation` → `tc(doc, field)`). **Closed vocabularies** (irrigation method, certification, order status, Indian states) → hand-written locale entries via `useEnumLabel(namespace, value)`; the value stays **English at rest** because it's a schema enum the server validates against, and translating it in the database would break every query and every existing document. **Proper nouns** (farmName, village, district) → left in Latin script deliberately; badly transliterating a place name is worse than not translating it.
- **`Category.i18n` is admin-editable, `Product.i18n` is not.** There are two dozen categories, they're permanent, and they're the most-read dynamic text in the storefront (home rail, drawer grid, filter chips, every seller's dropdown) — so the admin Categories form has optional Tamil/Hindi/Telugu override fields (`i18n_<lang>_name`, flat multipart fields since `FormData` can't express nesting) and **an override always wins over the glossary**. `categories.controller.js` only re-derives the machine translation when the source text actually changed, so an unrelated edit (sort order, image swap) can't silently overwrite a hand-correction. A rename cascades `categoryName` **and** `categoryNameI18n` onto every product in one `updateMany`.
- **Order lines and offers snapshot their translations**, exactly like they already snapshot title and price. `Order.items[].titleI18n` / `variantLabelI18n`, `Offer.productTitleI18n` / `unitI18n`. Reading them off the live product at render time would let a product edit — or a re-run of `npm run translate-content` — rewrite what a past order says it contained. A buyer who ordered in Tamil sees that order in Tamil forever, frozen at purchase time.
- **Search works cross-language, in both directions.** (a) The stored translations are mapped into the existing `product_text_index` (`i18n.ta.title`, `i18n.hi.description`, …) — **no new index slot**, same index, more mapped paths, which is the only reason it fits inside the M0 three-index cap. Atlas's default `lucene.standard` analyzer tokenises on Unicode word boundaries, which is correct for all three scripts (they're space-separated, unlike CJK); there is no Atlas analyzer for Tamil/Hindi/Telugu and using `lucene.english` on them would apply English stemming to Tamil. (b) A non-English query is rewritten through a **reverse glossary index** to carry its English equivalents alongside the original ("தக்காளி" → "தக்காளி tomato"). That second half matters most for the **vector** search: `Xenova/all-MiniLM-L6-v2` is English-trained, so embedding a bare Tamil string produces a near-useless vector, while the expanded string lands next to the English listings it should match.
- **Server-composed prose is translated server-side** (`server/src/i18n/strings/`, reached via `req.t(key, vars)` from `middleware/locale.js`). A string belongs there rather than in the client bundle when the server is the only thing that knows the numbers in it: a validation error naming the field that failed, a stock count, the Fair Price Negotiator's category average. `fairPrice.js` was restructured so each signal is a **complete sentence with placeholders**, never a fragment glued to another — English glues fragments happily, Tamil/Hindi/Telugu put the verb somewhere else and a joined list of translated clauses reads as nonsense.
- **The Farming Assistant answers in the knowledge base's language and says so.** The KB is admin-curated English prose; machine-translating retrieved chunks through a produce glossary would produce confident garbage. `assistant.knowledgeBaseLanguageNote` discloses it instead.
- **Language is chosen before anything else.** `LanguageGate` (in all three `main.jsx`) shows a one-time full-screen picker to a visitor who has never picked one, with every option written **only in its own script** — a menu that says "Tamil / Hindi / Telugu" *in Telugu* is useless to exactly the person most likely to be opening it. After that it's persisted, and the switcher lives in the buyer drawer + header, the farmer/admin `AppShell` top bar, and on the login pages (someone who can't read the login screen has to be able to fix that from the login screen).
- **`Accept-Language` on every request**, seeded from `localStorage` at module load in `api.js` — `AuthContext` fires `GET /auth/me` during the first render pass, before any effect runs, and that request would otherwise go out unlabelled. `EventSource` cannot set headers at all, so the SSE routes accept `?lang=` and `locale.js` honours both.
- **`npm run check-i18n`** diffs every language against English: missing keys, keys that no longer exist in English, placeholder sets that drifted (a dropped `{count}` renders a sentence with a hole in it), and "translations" still byte-identical to the English. A missing key silently falls back to English, which is the correct runtime behaviour and precisely what makes the gap invisible until a judge hits that one screen.
- **`npm run translate-content`** re-derives stored translations for every product/category already in the database. Not seed data (rule 10) — it creates nothing and invents nothing, it recomputes a derived field from content real users entered, and on an empty platform it does nothing and says so. It exists because the glossaries will keep growing, and adding "drumstick" tomorrow should improve every listing that already mentions it. It skips admin-corrected category translations unless `--force`.

Is a glossary in source "hardcoded data" under rule 10? No — that rule is about seed/demo **platform** data (products, users, KB articles). This is i18n resource data, the same category as the locale files, and it has to be in source for the same reason those do.

## User feedback: toasts, snackbar, confirm (2026-08-12)

One canonical channel for every "did that work?" moment, in
`packages/shared/src/context/ToastContext.jsx`, mounted above the router in all
three apps' `main.jsx`. Before it, feedback was scattered: some actions set a
local error string rendered inline, some threw failures away in a silent
`catch {}`, destructive actions used the browser's blocking `window.confirm`,
and most *successful* actions said nothing at all — a farmer deleting a listing
watched a row vanish with no confirmation, and a failed delete looked identical
to a successful one.

```js
const { toast, snackbar, confirm } = useToast()

toast.success("Listing published", "\"Alphonso Mangoes\" is live")
toast.error("Couldn't place your order", err.message)
await toast.promise(p, { loading: "Saving…", success: "Saved", error: "Couldn't save" })

snackbar.show("Added to cart", { actionLabel: "View cart", onAction: () => navigate("/cart") })

if (await confirm({ title: "Delete this listing?", confirmLabel: "Delete", tone: "danger" })) { … }
```

Three surfaces, deliberately distinct — not one component doing everything:
- **toast** — transient status, top-right stack, never blocks. The default.
- **snackbar** — bottom, **single slot**, carries exactly ONE action. For
  outcomes with a natural follow-up. Single-slot because a stack of actionable
  bars is a decision pile-up, not feedback.
- **confirm** — promise-based dialog. Same `if (await confirm(...))` shape
  `window.confirm` had, so adopting it was one line per call site.

Load-bearing details, none of them cosmetic:
- **Both viewports portal to `document.body`.** The buyer app's sticky header
  uses `backdrop-blur`, which makes it a containing block for `position: fixed`
  descendants — a toast rendered inside that subtree would size itself against
  the header's 64px instead of the viewport. Same gotcha as `MobileMenu`, see
  "Known gotchas".
- **Errors use `role="alert"` / `aria-live="assertive"`; everything else
  `role="status"` / `polite`.** A failure needs to interrupt a screen reader;
  a success confirmation does not.
- **`toast.promise` re-throws.** A feedback helper must never swallow the thing
  it is reporting on.
- **Identical consecutive toasts collapse to a `×N` count** rather than
  stacking duplicates, and the stack caps at 4 so a burst can't cover the page.
- Use `--color-brand-text`, never `--color-brand-400`, for toast link/icon
  foregrounds — brand-400 sits at ~2.3:1 on the light theme's white card.

**The mutate-then-refresh trap (fixed 2026-08-12, worth not reintroducing):**
a hook whose `refresh()` can reject, awaited *after* a write has already
succeeded, propagates that rejection out of the mutator — so the caller reports
"Couldn't post your review" about a review that was posted. Inverted feedback is
worse than none: the user retries and double-posts. Every list hook's `refresh`
therefore **catches internally and never rejects**, exposing `error` state
instead.

Since the cache migration (see "Client data + image caching" below) this is
structural rather than a rule each hook has to remember: mutators call
`invalidate()`, which only marks entries stale and revalidates in the
background, so nothing a refetch does can turn a successful write into a
failure message. The related hazard — a failed load rendering the *previous*
tab's rows under the new tab's label, or an empty state asserting "no farmers
yet" when the request merely failed — is also structural now: each tab is its
own cache key, so one key can never hold another's rows, and a first-ever load
that fails has `data === undefined` (deliberately distinct from `[]`) and
surfaces as an error rather than an empty state. What changed deliberately: a
failed *revalidation* over data that already loaded now keeps that data on
screen alongside the error instead of wiping it, so a dropped connection no
longer throws away a good list.

## Client data + image caching (2026-08-12)

Every data hook used to own its result in local `useState`, so leaving a page
and coming back re-ran the whole fetch and re-showed the skeleton for data that
had been on screen a second earlier. The buyer app had it worst: `StoreShell`
is not a layout route — every page renders its own — so a route change
unmounted and remounted the entire chrome and re-fetched `GET /cart` on *every*
navigation, back/forward included.

**One store, in `packages/shared/src/lib/queryCache.js`.** A module-level
`Map` of `key -> {data, error, updatedAt, promise, listeners}` with
stale-while-revalidate reads, per-key request de-duplication, prefix
invalidation, and a `clearCache()` purge. No new dependency: `useCategories`
and `useBanners` had already hand-rolled a `cache` + `inflight` pair each, and
this is that same idea generalised once, with subscriptions so every mounted
instance shares one copy instead of each holding its own.

- **`packages/shared/src/lib/queryKeys.js` is the single source of every key**
  and every `staleTime`. Invalidation is prefix-based, so a key string is an
  API between a mutation in one file and a list rendered in another — spelled
  inline they'd drift, and the failure mode is a stale grid with no error
  anywhere. `qk.productSearch()` is deliberately nested under the `products:`
  prefix so product writes invalidate cached searches for free.
- **`useQuery` (`packages/shared/src/hooks/useQuery.js`)** is the only read
  primitive. `loading` is true **only when there is nothing to show yet** — a
  background revalidation must never re-raise a skeleton over data already on
  screen, which is the entire point. The fetcher is held in a ref and is *not*
  a dependency (callers write it inline, so its identity changes every render);
  `key` alone identifies a request, which is the discipline queryKeys enforces.
- **`npm run test:cache`** runs `packages/shared/src/lib/queryCache.test.mjs` — 29
  plain-Node assertions over the store (dedupe, the staleTime boundary,
  stale-while-revalidate, error-preserves-data, prefix invalidation, key
  stability, multi-subscriber refetch). Two of its sections guard bugs that
  actually shipped into this file and were caught there rather than by using
  the app; both are called out in "Known gotchas". Run it after touching
  `queryCache.js` — the failure modes are invisible in the UI until they're
  catastrophic, because a stale-but-plausible list looks exactly like a correct
  one.
- **`clearCache()` on every identity change** — `AuthContext.startSession` and
  `logout`. This is a correctness requirement, not housekeeping: the cache is a
  module-level Map that outlives every component and these are SPAs that don't
  reload on logout, so without it the next person to log in on the same browser
  sees the previous user's cart, orders and admin lists rendered from cache
  *before* any revalidation. Marking entries stale is **not** sufficient —
  stale-while-revalidate paints the stale value first. Any future auth path
  must go through `startSession`, never `setToken` directly. `orders:list` and
  `offers:list` are one key serving two role-scoped bodies; that is safe only
  because of this purge.
- **`clearCache()` on language change** (`I18nContext`) — every request carries
  `Accept-Language` and the server composes prose itself (validation errors,
  Fair Price reasoning), so a cached response is language-specific in a way the
  key can't express. Purging is the honest fix; keying by language would double
  the cache and still leave the rendered page in the old language.
- **`enabled: false` still means "fetch nothing"** — `useQuery` routes a
  disabled hook onto a `disabled:` entry so it can't fetch or cross-notify,
  while `useCart`'s *mutations* still write through to the shared `cart:root`
  entry. That's what replaced the old `agrilink:cart-updated` window event:
  `ProductCard` mounts `useCart(false)` (a 60-tile grid must not fire 60 cart
  fetches) and its quick-add still updates `StoreShell`'s header badge.
- **SSE handlers invalidate keys, they don't call `refresh()`.** Toasts stay in
  the event handler so they fire exactly once per event; the data side is
  invalidation, so it can't re-enter the handler and announce a delivery twice.
  `FarmerOrders` no longer reaches into the other hook's `refresh()` by hand —
  `useOffers.updateStatus` invalidates orders/products/stats itself, because
  accepting an offer creates a real Order and decrements stock.

**Images: the bytes were never the problem.** The three GridFS routes already
sent `Cache-Control: public, max-age=31536000, immutable`, and that is correct
because a GridFS id is effectively content-addressed here — an edit uploads a
*new* file and swaps the reference, so bytes behind an id never change. A JS
blob cache would be pure redundancy. What was actually missing:

- **`packages/shared/src/components/ui/Img.jsx`** is now the only `<img>` for
  API-served images (14 call sites). It is lazy by default (`priority` opts the
  hero, category rail and product gallery back into eager — lazy-loading an LCP
  image is its own bug), `decoding="async"`, has a pulse placeholder and a real
  `fallback` instead of the browser's broken-image glyph.
- **The no-flash trick is the visible half of the caching work.**
  `lib/images.js` keeps a session `Set` of URLs that have decoded — a
  *decode-state memo, not a blob cache* — so a remounted image paints opaque on
  its first frame with no placeholder and no transition. Without it, HTTP
  caching makes the bytes free while the image still visibly fades in again.
- `Img` sets opacity/transition **inline**, because callers pass their own
  `transition-transform` (ProductCard's hover zoom) and two `transition-*`
  utilities on one element fight over `transition-property` by stylesheet
  order. It also takes `as` — its wrapper `<div>` is invalid inside a `<p>`.
- **Server:** the caching policy for all three image routes lives once in
  `server/src/lib/gridfs.js` (`streamImageTo` / `sendImageNotFound`), which
  also gives 404s a short `max-age` (a moderated-away photo used to re-request
  forever on every render) and strips `Vary: Accept-Language` from image
  responses, whose bytes are identical in every language.
- **`locale.js` now calls `res.vary()`, not `res.setHeader("Vary", …)`** —
  `setHeader` replaced the header outright and destroyed the `Vary: Origin`
  that `cors()` had already set, leaving responses origin-dependent while
  advertising that they weren't.

## Repo layout

```
/
├── CLAUDE.md              this file — product spec + architecture reference
├── README.md              setup/run instructions
├── package.json           root workspace: server, apps/farmer, apps/buyer, apps/admin
├── .claude/launch.json    preview configs — farmer:5173, buyer:5174, admin:5175, server:4000
├── server/                Express + Mongoose API — shared by all 3 apps
│   └── src/
│       ├── config/        env (CLIENT_ORIGIN is comma-separated), db connection
│       ├── models/        User (phone + email, both sparse-unique; addresses[] embedded),
│       │                  Product, Cart, Order, Review, Document, Chunk, Conversation,
│       │                  Message, Event, OtpToken, Banner
│       ├── middleware/     auth (JWT + requireRole), upload (multer), errorHandler,
│       │                   locale (Accept-Language / ?lang= -> req.lang + req.t)
│       ├── i18n/           index.js (resolveLanguage + t), strings/{en,ta,hi,te}.js
│       │                   (prose the SERVER composes: errors, Fair Price reasoning),
│       │                   glossary/{ta,hi,te}.js (600-670 agri/marketplace terms
│       │                   each, for translating farmer-typed CONTENT)
│       ├── lib/            embeddings.js, llm.js, rag.js (shared farming KB),
│       │                   productSearch.js (product hybrid search), gridfs.js,
│       │                   events.js, chunker.js, translate.js (glossary engine +
│       │                   reverse index for cross-language search queries)
│       ├── controllers/    + routes/  one pair per resource, admin/* separate
│       └── scripts/        createIndexes.js, checkIndexes.js, bootstrapAdmin.js,
│                            resetDb.js, migrate.js, translateContent.js, e2e.js
│                            (no seed.js — by design)
├── packages/
│   └── shared/src/        NOT an npm package — referenced via each app's Vite
│       │                  `resolve.alias` (@shared -> this dir), see "Multi-app
│       │                  architecture" above for why
│       ├── i18n/           the whole UI translation layer — engine.js (lookup +
│       │                    {placeholder} interpolation + Intl.PluralRules),
│       │                    I18nContext.jsx (useT/useI18n), locales/{en,ta,hi,te}.js
│       │                    (~810 keys each), enums.js (useEnumLabel for closed
│       │                    vocabularies), content.js (useContentTranslation for
│       │                    farmer-typed content), TransText.jsx (React nodes inside
│       │                    a translated sentence), LanguageSwitcher, LanguagePicker
│       ├── context/        AuthContext, NavConfigContext
│       ├── lib/             api.js (fetch wrapper, stamps Accept-Language), sse.js
│       │                    (?lang= — EventSource can't set headers), format.js
│       │                    (Intl currency/date/relative-time per locale),
│       │                    animations.js, constants.js,
│       │                    queryCache.js (the SWR store), queryKeys.js (every cache key
│       │                    + staleTime), images.js (GridFS URLs + decode-state memo)
│       ├── hooks/           useQuery (the one read primitive — every hook below is built
│       │                    on it except useLiveFeed/useProfile, which have no GET),
│       │                    useProducts, useCart, useOrders, useReviews, useAdmin*,
│       │                    useConversations, useChat, useSearch, useAddresses,
│       │                    useDashboardStats, useLiveFeed, useProfile (name + email),
│       │                    useBanners (public) / useAdminBanners (CRUD)
│       ├── components/      layout/ (AppShell, Navbar, MobileMenu), ui/ (incl. Img — the
│       │                    only <img> for API-served images), chat/, marketplace/
│       └── pages/           PhoneAuth (farmer/buyer login), Assistant, SearchPlayground,
│                            Settings — reused verbatim across apps
└── apps/                  three independently deployable Vite + React apps (JS, not TS)
    ├── farmer/src/        Landing, Auth, FarmerDashboard, MyProducts, FarmerOrders
    ├── buyer/src/         pages/ Auth, Marketplace (home + search results), ProductDetail,
    │                      Cart, Checkout, Orders, Profile (identity + address book) — no
    │                      Landing.jsx ("/" IS the public store), no Assistant/Search
    │                      Playground/Settings (farmer-only / renamed+rebuilt, see above).
    │                      components/ StoreShell (app-bar + drawer chrome, no bottom nav —
    │                      not AppShell), SearchOverlay, HeroCarousel, CategoryRail,
    │                      ProductRail, BottomSheet (edit-profile + address forms).
    │                      hooks/ useRecentlyViewed (localStorage-only, no backend model)
    └── admin/src/         Landing, Auth (email/password, not shared PhoneAuth),
                           AdminDashboard, AdminFarmers, AdminProducts, AdminCategories,
                           AdminBanners
```

## REST surface (canonical — every resource follows this shape)

Pages are thin: call a hook, hook calls `api.{get,post,put,del}`, nothing fetches inline in a component. Every owner-scoped resource has full CRUD.

| Resource | GET | POST | PUT | DELETE |
|---|---|---|---|---|
| `/api/auth` | `/me` | `/check-phone`, `/register` (phone+otp), `/login` (phone+otp OR email+password) | `/me` | `/me` (cascades everything owned) |
| `/api/products` | `/`, `/:id` (public browse) | `/` (farmer creates) | `/:id` (farmer edits own) | `/:id` (farmer removes own) |
| `/api/cart` | `/` | `/items` (add) | `/items/:productId` (qty) | `/items/:productId`, `/` (clear) |
| `/api/addresses` | `/` (buyer's own) | `/` (auto-default if first) | `/:id` (edit), `/:id/default` (exclusive set-default) | `/:id` (hands default to a remaining address if it was the one deleted) |
| `/api/orders` | `/` (buyer: own; farmer: received) | `/checkout` (cart → orders, splits by farmer) | `/:id/status` (farmer updates) | — (no delete, only status transitions) |
| `/api/offers` | `/` (buyer: own; farmer: received) | `/` (buyer proposes a price — computes fairPrice/reasoning) | `/:id/status` (farmer accepts/rejects; accept creates a real Order) | — |
| `/api/reviews` | `/product/:productId` | `/` (buyer, requires delivered order) | — | `/:id` (own review) |
| `/api/chat` | `/conversations`, `/conversations/:id/messages` | `/message` | `/conversations/:id` (rename) | `/conversations/:id` |
| `/api/search` | `/?q=&mode=` (playground: products or farming KB) | — | — | — |
| `/api/stats` | `/dashboard` (role-aware: farmer sales vs admin platform-wide) | — | — | — |
| `/api/live` | `/feed` (SSE) | — | — | — |
| `/api/banners` | `/` (public, active only), `/admin` (admin, all + inactive) | `/` (admin, image required, product optional) | `/:id` (admin) | `/:id` (admin) |
| `/api/admin/*` | users, products, stats (unscoped) | — | verify farmer, moderate product | — |

## Key architecture decisions & why

- **JS, not TS**, on both ends — small team, tight clock.
- **Hand-rolled i18n engine, not react-i18next** — see "Multilingual" above. ~40 lines against a large dependency + a second config format, because `Intl.PluralRules`/`Intl.NumberFormat`/`Intl.RelativeTimeFormat` already do the genuinely hard parts (Hindi putting 0 in the "one" plural category, the Indian 12,34,567 lakh grouping, "3 दिन पहले") correctly and for free.
- **Content translation is a glossary at write time, not an API at read time** — deterministic, offline, instant, zero cost per listing, and it stores its own honesty metric (`translationCoverage`). Same reasoning as `llm.js` and the Fair Price Negotiator: nothing in the demo path can be rate-limited, cost money, or go down.
- **System Indic fonts, not `@fontsource` packages** — Geist Sans has no Tamil/Devanagari/Telugu glyphs, but every target platform already ships good faces for all three (macOS `* Sangam MN`/Kohinoor, Windows Nirmala UI/Latha/Gautami, Android Noto). Zero bytes, zero dependencies, and — the part that matters for a rural user on a slow connection — zero webfont round-trips before text is readable. Geist stays first in each stack so Latin/numerals still render in the design's own face.
- **Three apps, one backend, no npm-package shared library** — see "Multi-app architecture" above. The `packages/shared` alias approach was chosen over a real npm workspace package specifically to avoid Vite/Fast-Refresh edge cases with linked packages, at the cost of needing the Tailwind `content` glob duplicated per app.
- **Phone/OTP over email/password for farmer & buyer** — see "Authentication" above. Deliberately not "real" auth (OTP is a fixed demo value) — the point is matching the target users' actual sign-up expectations, not building a production auth system in an 18.5-hour window.
- **Tailwind v3**, not v4 — battle-tested toolchain, zero appetite for build tooling debugging mid-event.
- **Local embeddings** (`@xenova/transformers`, `Xenova/all-MiniLM-L6-v2`, 384-dim) for *both* Product search and Farming Assistant retrieval — zero API key, zero internet dependency after first model download.
- **LLM generation is the local template/retrieval-grounded stub, permanently** (see constraint #7 above) — this used to be described as a "fallback," it's now the actual product decision.
- **Farming Assistant knowledge base is shared, not owner-scoped** — a real change from the original chassis's per-user Document model. See "AI features" above.
- **Async product/document processing**: same pattern as before — respond immediately, embed in background, flip status, change stream pushes the update over SSE. This is still the single flow that demonstrates GridFS + async pipeline + vector embedding + change streams + live UI together — now demoed as "upload a product photo → listing goes live → farmer sees it verified-pending in real time" instead of a generic document.
- Change streams require a replica set — Atlas (even M0) is always a replica set, a local standalone `mongod` is not.

## Demo script (~4 minutes — written before more code, per the runbook)

1. **0:00–0:20 — Hook.** "Farmers lose a large share of their margin to middlemen. AgriLink connects them directly to buyers — built on a single MongoDB Atlas cluster, nothing else." (state the "one database, everything" thesis up front)
2. **0:20–1:10 — Buyer flow.** Open the **buyer app** (its own URL/tab) — the very first screen is the **language chooser**, each option in its own script. Say why out loud: *"our users are in tier-2 and tier-3 districts and most of them don't read English — so this is the first question the app asks, not something buried in settings."* Pick **தமிழ்** and keep going in Tamil. Land straight on the marketplace home, **no login wall**, exactly like a real store (hero carousel, category rail, per-category product rails) — tap the search icon for the full-page search-as-you-type, or a category tile → results grid → open a listing, show the **Crop Passport** (harvest date, irrigation, fertilizer, pesticide status, live freshness label) → tap Add to Cart, *now* it asks for login (phone + OTP) → back to cart → checkout → order created. Worth saying out loud: "browsing is public, exactly like Flipkart or Amazon — you only log in when you're actually buying."
   - **The line that lands:** point at a product tile and note that *the farmer typed that listing in English*. The title, the description, the pack size and the category are all being translated on the way in by a local glossary in MongoDB — no translation API, nothing that can go down mid-demo. Then search for **"தக்காளி"** and get the tomato listings back: the query is rewritten to carry its English equivalent for the vector half, and the stored Tamil title is mapped into the same Atlas Search index for the keyword half. **One index, no extra slot.**
3. **1:10–1:30 — AI Fair Price Negotiator (buyer side).** On a listing in a category where the farmer has ≥3 listings (set this up beforehand — there's no seed data, so comparables only exist if you created them), click "Make an offer," propose a lower price → the reasoning shown is real: category average across N other verified listings, this farmer's own average, computed live via `$avg` aggregation, not a canned string.
4. **1:30–2:10 — Farmer flow.** Switch to the **farmer app** (separate tab/URL — same backend, different deploy) → log in with phone + OTP → add a product with a real photo upload (GridFS, live) + fill in its Crop Passport → shows "pending verification" → incoming order from the buyer's checkout appears → update status Pending → Accepted, flip back to the buyer's screen to show it update **live, no refresh** (change streams). Worth a line in the pitch: three apps, one database. Then show the pending offer from step 3 and accept it — a real Order appears immediately.
5. **2:10–2:40 — Farmer Sales Dashboard.** Revenue, best-sellers, low stock — one `$facet` aggregation, one round trip.
6. **2:40–3:10 — AI Farming Assistant.** Ask a real farming question, grounded cited answer streams in — zero API key, running locally.
7. **3:10–3:40 — Admin panel.** Switch to the **admin app** → log in with email/password → verify a pending farmer, moderate/remove a listing, platform-wide stats.
8. **3:40–4:00 — Close.** Recap the MongoDB checklist fast: Vector Search, Atlas Search, hybrid/RRF, GridFS, Change Streams, Aggregation, multi-document transactions, TTL indexes — plus the Fair Price Negotiator, the Crop Passport, and four-language support down to the product titles, all built on the same aggregation/document-model primitives, nothing bolted on. "One database. Every feature. Four languages. Zero external AI dependency."

## Environment setup (do this first)

1. Free **MongoDB Atlas M0 cluster** — Database Access user + Network Access `0.0.0.0/0` (avoid wifi/IP churn killing the connection mid-event).
2. `server/.env` — copy `server/.env.example`, fill in `MONGODB_URI`, `JWT_SECRET`. No AI API key needed or used. `CLIENT_ORIGIN` defaults to all three local dev ports if left unset.
3. `npm run install:all` from root.
4. `npm run create-indexes` — the three Atlas Search indexes the M0 budget allows, plus a native `$text` index and the compound btree indexes. **Takes 1–2 min to build** on Atlas's side; `npm run check-indexes -- --watch` polls until all three report READY + queryable. Search degrades to a native-MongoDB fallback while they build rather than 500ing (`lib/searchHealth.js`).
5. `npm run check-i18n` — verifies all four language bundles are complete and their placeholders line up. Pure static check, no database, run it any time. After adding listings, `npm run translate-content` re-derives their Tamil/Hindi/Telugu text (needed only for content created before this feature, or after the glossaries grow — new listings are translated on save).
6. `npm run bootstrap:admin` — creates the single admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` in `server/.env`. **There are no demo farmer/buyer accounts** — sign up in the apps with any Indian mobile number (OTP shown on screen in demo mode). The platform starts empty on purpose; `npm run reset-db` returns it to empty.
7. `npm run dev` from root — server (4000) + farmer (5173) + buyer (5174) + admin (5175) via `concurrently`.

## Timeline / runbook

- **Problem statement dropped, scope locked** — this file reflects the locked plan.
- **Now → ~10:30 PM:** build the vertical slice above, backend first (models → routes → hooks), then frontend pages.
- **~10:30 PM: deploy.** A working ugly deployed app beats a beautiful localhost-only one.
- **10:30 PM–~4 AM:** depth — lean into the MongoDB Atlas checklist, polish the admin panel.
- **~4–7 AM:** polish, and build up convincing demo content **through the apps** (real listings with photos across several categories, a few completed orders with reviews, 2–3 knowledge-base articles) — there's no seed script, so budget real time for this. Responsive pass on real mobile/tablet viewports.
- **~7–8 AM:** rehearse the demo script above 3×, **record a backup demo video**.
- **8–9 AM:** buffer, submission.

## Known gotchas (found the hard way — don't reintroduce)

- **A cache purge must refill on a microtask, never synchronously — the caller changes identity *after* calling it.** `AuthContext` does `clearCache(); setToken(...)`, so a synchronous refill inside `clearCache()` fires its requests while the **outgoing** user's token is still in `localStorage`, fetching their cart and orders straight back into the cache the logout just purged. That is the exact cross-user leak the purge exists to prevent, reintroduced by the purge itself. `queueMicrotask` defers the refill until the caller's synchronous body (including `setToken`) has finished. Deliberately fixed in `clearCache()` rather than by reordering the two call sites, so a future auth path can't reopen it. Logout additionally passes `{refetch: false}` — those pages are about to unmount, so refilling would only produce a burst of 401s. Guarded by `npm run test:cache` §5b/§5c.
- **Never `Map.clear()` a store that components hold subscriptions into — reset the entries in place.** `clearCache()` originally emptied the `entries` map, which looks equivalent to blanking every entry and is catastrophic: `subscribe()` closes over the entry *object* it was handed, while `getSnapshot()` goes through `getEntry()` and mints a **fresh** one once the map is empty. Every mounted component ends up listening to a detached object and reading from a new one, so no later write can ever reach it — it never re-renders again. `useQuery`'s fetch effect doesn't re-run either (its deps didn't change), so the symptom is a page frozen on a skeleton forever. Worst trigger is a **language switch**, which remounts nothing. `clearCache()` now resets entries in place, deletes only unwatched ones, and re-runs the refetchers of anything still on screen. Guarded by `npm run test:cache` §5.
- **A CSS transition can't animate when the property being transitioned and the `transition` declaration itself change in the same render.** `Img`'s fade set `opacity: 0 -> 1` and dropped `transition: opacity` in the same commit, so the browser had nothing to interpolate and the fade silently never ran. Fixed with the Web Animations API (`el.animate(...)`) instead, which as a bonus doesn't fight the caller's own `transition-transform` over `transition-property`. Same family as the framer-motion gotcha below: for anything that appears after an async event, prefer an animation over a mount-time transition.
- **A response that is already streaming can't be turned into an error — `res.destroy()`, don't `res.end()`.** A GridFS read that fails mid-stream has already sent `200` + `Cache-Control: immutable`; ending the response normally makes the browser accept the truncated bytes as the whole file and cache them for a year. Destroying the socket makes it a failed transfer instead, which `Img`'s `onError` fallback handles.
- **`staleTime: 0` must mean "always revalidate", and a `>` comparison silently makes it mean the opposite.** `queryCache.js` compares `Date.now() - updatedAt >= staleTime`, not `>`. With `>`, an entry written in the same millisecond has age `0`, and `0 > 0` is false — so a zero stale time behaved like an infinite one and the entry never refetched. Only shows up at the boundary, which is exactly the case that matters. Caught by the cache's own unit checks, not by using the app.
- **A `{/* comment */}` is only valid in JSX *children* position, not in expression position.** Inside `{cond && ( … )}` the parenthesised part must be a single expression, so a leading `{/* … */}` there is a parse error (`Expected ")" but found "className"`), not a comment. Put the comment above the `{cond && (` line, or use a plain `/* … */`.
- **Two Tailwind `transition-*` utilities on one element fight over `transition-property`, and the winner is decided by stylesheet order, not the order you wrote them.** `Img` needs an opacity transition while loading; `ProductCard` passes `transition-transform` for its hover zoom onto the same `<img>`. Setting the fade via an inline `style` instead of a class makes it deterministic — inline wins, and dropping the inline `transition` once loaded hands the property cleanly back to the caller's class.
- **`res.setHeader("Vary", …)` REPLACES the header — use `res.vary()`.** `cors()` has already set `Vary: Origin` by the time `localeMiddleware` runs; clobbering it left every response origin-dependent while advertising that it wasn't, so a shared cache in front of the three allow-listed frontends could hand one origin's CORS headers to another. `res.vary()` appends and de-duplicates. Related: `Vary: Accept-Language` is actively harmful on the immutable image routes (byte-identical in every language, and it shatters one image into a cache entry per header string), which is why `streamImageTo` strips it back off.
- **A `<div>` inside a `<p>` is invalid HTML and the browser silently closes the paragraph around it.** Any shared component that renders a wrapper element needs an escape hatch before it can be used inline in body copy — hence `Img`'s `as` prop (`AdminBanners` renders a 16px thumbnail inside a caption `<p>`).
- **Never put a `position: fixed` panel (a drawer, a modal) inside an element that has `backdrop-blur-*` / `backdrop-filter`.** `backdrop-filter` (like `transform` or `filter`) makes its element a new containing block for fixed descendants, so `inset-y-0` on the drawer resolves against the *header's* height (e.g. 64px) instead of the viewport, silently squashing it. Render fixed-position overlays as a sibling *after* the blurred header closes, never as its child. This broke `MobileMenu` once (see `Navbar.jsx`) — `AppShell`'s own mobile drawer is fine because it was already structured as a sibling.
- **`mask-image` / `-webkit-mask-image` fades an element's entire painted output, not just its `background-image`.** Never apply a decorative mask (like `.dot-grid-bg`) to an element that also contains real foreground content — put the masked pattern on its own `absolute inset-0 pointer-events-none` layer instead. This silently faded out real hero/page content to near-invisible once.
- **Prefer a plain CSS `@keyframes` animation over a framer-motion `initial="hidden" animate="visible"` mount transition for content that mounts asynchronously after a fetch** (e.g. search results appearing after a button click). The mount-triggered variant transition doesn't always fire reliably after a React Fast Refresh / Strict Mode cycle in dev, leaving content stuck at `opacity: 0`. A CSS animation fires unconditionally on DOM insertion — see `.animate-result-in` in `index.css`. Framer-motion is fine for `whileInView` (scroll-triggered) and for content that's already mounted when the page loads.
- **Admin must never get a route to the shared `Settings.jsx` page.** Its "delete account" flow cascade-deletes every `Document`/`Chunk` owned by the caller — and the entire shared farming knowledge base is owned by the admin account that created it through the Knowledge Base page (see "AI features"). Giving admin a working Settings page would make "delete my account" a one-click way to wipe the Farming Assistant's knowledge base for every farmer and buyer. `apps/admin/src/nav.js` has no Settings entry and `App.jsx` passes `settingsPath={null}` to `NavConfigProvider` on purpose — don't add either back without re-solving this.
- **Editing a file in `packages/shared` while a Vite dev server already has it loaded can throw a one-time `ReferenceError` in the browser** (e.g. "X is not defined") if the edit adds a new top-level function — Fast Refresh's hot-patch can briefly apply the caller before the callee exists in the same pass. The file itself is fine; a hard reload (not just HMR) clears it. Don't mistake this for a real bug and go hunting in application logic — reload first, check the actual file content second.
- **Fire-and-forget async work (anything kicked off after `res.json()` without an `await`, like document/product ingestion) must never let a promise reject** — an unhandled rejection there crashes the *entire Node process*, taking down every other user's in-flight request with it, not just the request that spawned it. Concretely reproduced once: delete a document (or its owner's whole account) while its background embedding is still running, and a stray `document.save()` on the now-deleted doc throws `DocumentNotFoundError` with nothing downstream to catch it. Fixed by (a) using `Model.updateOne({_id}, {...})` instead of `doc.save()` for any write that happens after an `await` in background work — a zero-match `updateOne` is a silent no-op, where `.save()` throws — and (b) a `.catch(() => {})` on every detached promise chain as a backstop. `server/src/index.js` also has a process-level `unhandledRejection` logger as a last line of defense, but that's a safety net, not a substitute for (a)/(b) — apply the same pattern to Product image processing.
- **`bg-[var(--some-color)]/NN` (Tailwind's opacity-modifier syntax on an arbitrary CSS-variable value) can silently generate no CSS rule at all**, leaving the element fully transparent instead of translucent — found when a "make this glassy header more opaque" request turned out to be a real bug, not a tuning ask: `getComputedStyle(header).backgroundColor` was `rgba(0,0,0,0)` despite the class saying `/95`, and `document.styleSheets` confirmed Tailwind had emitted a rule for `bg-[var(--color-bg-primary)]` but nothing at all for the `/95` variant. Every sticky/glassy header and bottom-nav across all three apps (`StoreShell.jsx`, `AppShell.jsx`, `Navbar.jsx` — 5 call sites) had this bug simultaneously, relying entirely on `backdrop-blur` to look frosted. The fix: skip Tailwind's opacity-modifier mechanism for CSS-variable colors entirely and spell out `bg-[color-mix(in_oklch,var(--color-bg-primary)_95%,transparent)]` — an arbitrary value Tailwind passes straight through as raw CSS, so it always works regardless of whether the modifier syntax can parse the variable. **When verifying "is this actually translucent," check `getComputedStyle(el).backgroundColor` in the browser — don't trust a screenshot,** since `backdrop-blur` alone can look convincingly frosted even at zero background opacity.
- **A focused form control can show two nested focus borders/rings at once** — the site-wide `:focus-visible { outline: 2px solid var(--color-focus); ... }` in `index.css` (an accessible-by-default focus indicator for every interactive element) plus a component's own `border` + `focus:border-[var(--color-brand-500)]` treatment (used by `Input`/`Select`/`Textarea` in `Primitives.jsx` and any one-off control built the same way, e.g. `StoreShell`'s theme dropdown). A component setting `outline-none` doesn't reliably win against the global rule by itself — same-specificity plain-CSS selectors resolve by source order, so it depends on exactly where in `index.css` each rule happens to sit. Fixed at the root: the global `:focus-visible` rule is wrapped in `@layer base`, so Tailwind's layer order (`base` < `utilities`) makes any element's own `outline-none` utility *always* win, regardless of source position or specificity math. Don't re-introduce a bare (unlayered) `:focus-visible`/`:focus` rule in `index.css` — it'll reopen the same double-border bug on every custom-focus-styled control app-wide, not just wherever you happened to be working.

- **Never build a user-visible sentence by concatenating two `t()` calls or a prefix/suffix key pair.** English word order is not Tamil/Hindi/Telugu word order, and the translator ends up forced to leave one key empty and cram the whole sentence into the other — which stops being solvable the moment there are three parts. One sentence = one key with `{placeholders}`. If part of the sentence needs its own styling or is a React node, use `<TransText k="..." values={{ phone: <span/> }} />` (`packages/shared/src/i18n/TransText.jsx`), which splits the *translated* string on its placeholders and splices the nodes in wherever that language put them. This bit the OTP screen once already ("Enter the code sent to {phone}" — Hindi and Tamil put the number first).
- **Never apply `uppercase` or wide `tracking-*` to Indic text.** Tamil, Devanagari and Telugu have no letter case, so `text-transform: uppercase` is inert, and the wide letter-spacing that goes with a small-caps eyebrow label pulls conjunct clusters apart into unreadable pieces. `index.css` neutralises both globally for non-Latin `[data-script]` values rather than requiring every call site to remember — don't work around that rule locally.
- **Never store a translated value in a field the server validates as an enum, or in `Category.slug`.** Enum values (`"Drip"`, `"pending"`, `"Organic (NPOP)"`) stay English at rest and are translated at render time by `useEnumLabel`; translating them in the database breaks every query and every existing document. `slug` is the URL key and the join key the storefront filters by, so it must be byte-identical in every language.
- **An empty string in an `i18n` sub-document is worse than a missing one.** `localizedField()` falls back to the English source only when the translation is *absent*; an empty string wins the `||` and renders as blank. Every writer (`translateFields`, `pickLang`, `snapshotI18n`, `plainI18n`) drops empty values for this reason — keep that invariant.

## Things to never do here

- Don't edit anything under `/Users/saai_siddharth/Projects/Start_Up/PixlNova` — read-only reference, unrelated project.
- Don't commit `.env` files or real API keys/connection strings.
- Don't add a second database or a non-MERN framework "just for this one feature."
- Don't re-add Wishlist, a standalone Notifications inbox, real payment processing, or an AI API key dependency without discussing first — all four were explicitly cut, not overlooked.
- Don't build a *farmer/buyer*-facing "upload your own document" UI for the Farming Assistant — that knowledge base is shared and **admin**-curated by design, not per-user content. (The admin app's Knowledge Base page is the intended and only write surface.)
- Don't reintroduce seed/demo data, and don't hardcode credentials, products, or knowledge-base articles in source. The platform starting empty is an explicit user requirement, not an oversight. (The i18n locale files and the content glossaries are **not** seed data — they're translation resources, and they belong in source for the same reason `en.js` does.)
- Don't add a user-visible string without adding it to `packages/shared/src/i18n/locales/en.js` and all three translations. `npm run check-i18n` exists to catch exactly this, and a missing key falls back to English *silently* — which is correct behaviour and precisely why the gap is invisible until someone hits that screen mid-demo.
- Don't add a translation API dependency (Google Translate, Azure Translator, an LLM call) for content translation. That was decided against for the same reason as constraint #9 — the glossary is offline, instant, free and can't go down.
- Don't add a fourth Atlas Search index without freeing a slot first — M0 caps the whole cluster at three, and the failure mode is a silent skip at setup time.
- The old single-app `client/` directory is superseded by `apps/farmer` + `apps/buyer` + `apps/admin` + `packages/shared` and is no longer in the root `package.json` workspaces list — it's dead weight, not a fallback. Don't resurrect it or copy from it as a source of truth; treat `packages/shared` and the three `apps/*` dirs as canonical. (Left on disk rather than deleted since this repo has no git history to recover it from if that turns out to be wrong — safe to delete once confirmed unneeded.)
