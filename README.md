# AgriLink — Farmer-to-Buyer Marketplace

A MERN + MongoDB Atlas marketplace connecting farmers directly with buyers — built for the DSCE x SmartBridge MongoDB Tech-Odyssey hackathon. Direct listings, hybrid AI search, a local-only farming assistant, live order tracking, and full role-based access — no middlemen, no external AI API key.

**Available end to end in English, தமிழ் (Tamil), हिन्दी (Hindi) and తెలుగు (Telugu)** — not just the buttons. A farmer types a listing in English; a buyer with the app set to Tamil sees the product title, description, pack size and category in Tamil, and can search for "தக்காளி" and find it. Translation runs on a local glossary inside MongoDB, so it costs nothing per listing and has no API to go down. See [CLAUDE.md § Multilingual](./CLAUDE.md) for how the two halves (UI locale files vs. content glossary) differ and why.

See [CLAUDE.md](./CLAUDE.md) for the full product spec, architecture reference, and MongoDB feature checklist.

**There is no demo/seed data.** The platform starts genuinely empty: every farmer, listing, order, review and knowledge-base article you see is something a real account created through the UI. The only bootstrapped record is the single admin account, and its credentials come from `server/.env`, not from source.

## Structure

Three independently deployable frontend apps, one shared Express + MongoDB Atlas backend:

- `apps/farmer` — list produce, manage inventory, handle incoming orders and offers, sales dashboard
- `apps/buyer` — publicly browsable storefront, search, cart, checkout, order tracking, offers, reviews
- `apps/admin` — verify farmers, moderate listings, curate the assistant's knowledge base, platform stats
- `packages/shared` — design system, hooks, and pages shared across the three apps (not an npm package — referenced via a Vite path alias)
- `server` — the one backend all three apps talk to

## Quick start

**1. Create a free MongoDB Atlas cluster** (M0 tier) at [cloud.mongodb.com](https://cloud.mongodb.com). Under Network Access, allow `0.0.0.0/0` for the hackathon (avoids wifi/IP churn). Copy the connection string.

> **Atlas Search index budget:** an M0 cluster allows only **three** Atlas Search / Vector Search indexes across the *entire cluster*. AgriLink uses all three. If you've loaded Atlas's sample datasets, `sample_mflix` ships with a search index that occupies one slot — drop that index (or the sample database) first, or `create-indexes` will report the cap and skip one.

**2. Install everything:**
```bash
npm run install:all
```

**3. Configure the server:**
```bash
cp server/.env.example server/.env
```
Fill in `MONGODB_URI`, `JWT_SECRET` (any random string), and `ADMIN_EMAIL` / `ADMIN_PASSWORD`. No AI API key is needed or used — embeddings and answer generation both run locally. `CLIENT_ORIGIN` defaults to the three local dev ports if left unset.

**4. Create the Atlas Search + Vector Search indexes:**
```bash
npm run create-indexes
```
Builds take 1–2 minutes on Atlas's side. Watch them with:
```bash
npm run check-indexes -- --watch
```
Search degrades gracefully while they build (falls back to a native MongoDB query) rather than erroring.

**5. Create the admin account:**
```bash
npm run bootstrap:admin
```
Reads `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env`. Idempotent — re-run after changing the password to rotate it. Admin is the one role that can never be self-registered through the API.

**6. Run it:**
```bash
npm run dev
```
Server: http://localhost:4000 · Farmer: http://localhost:5173 · Buyer: http://localhost:5174 · Admin: http://localhost:5175

## First run — filling the platform

Nothing is pre-populated, so in order:

0. **Pick a language.** Every app opens on a one-time language chooser (each option written in its own script). You can change it any time afterwards — from the drawer in the buyer app, or the top bar in the farmer and admin apps. Everything below works identically in all four.
1. **Admin app** (`:5175`) → log in with your `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
2. **Admin → Categories** → click *Add starter set* (or create your own). Sellers can't list anything until at least one category exists — the taxonomy is admin-owned, and each category can carry its own tile image that replaces the default icon on the storefront. Each category is auto-translated into all four languages on save; the form also has optional Tamil/Hindi/Telugu override fields if you want to hand-correct a label (an override always wins over the automatic translation).
3. **Admin → Knowledge Base** → add an article or two. The Farming Assistant answers *only* from these, and will honestly say it doesn't know until at least one exists. Each article is chunked, embedded locally (384-dim, no API key), and indexed for vector search — the row shows "Processing" until that finishes.
4. **Farmer app** (`:5173`) → enter any Indian mobile number → you'll be asked for a name (new account) → create a listing: up to **6 photos**, up to **6 pack sizes** (each with its own price, optional "was" price for a discount badge, and its own stock), and a Crop Passport. **Type the listing in English** — the form says so — because that's the source the Tamil/Hindi/Telugu versions are generated from on save. Words the glossary doesn't know (a varietal name, your farm's name) pass through unchanged rather than being guessed at, and the listing records what share of it actually matched.
5. **Buyer app** (`:5174`) → browse with no login at all → pick a pack size → add to cart (*now* it asks you to log in) → checkout.
6. **Admin → Farmers / Listings** → verify the farmer, approve or reject listings.

### Logging in (farmer / buyer)

Phone + OTP. There's no SMS provider wired up on purpose (nothing that can be rate-limited, cost money, or go down mid-demo), so the server issues a real OTP record in MongoDB with a TTL index, attempt limiting, and single-use consumption — and in demo mode it uses a fixed code and shows it on the login screen so a tester is never stuck.

Set `OTP_DEMO_MODE=false` in `server/.env` to switch to genuinely random codes; they then appear only in the server log, which is exactly where a real Twilio/MSG91 call would slot in.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | server + all three apps together |
| `npm run dev:server` / `dev:farmer` / `dev:buyer` / `dev:admin` | run just one |
| `npm run create-indexes` | (re)submits Atlas Search + Vector Search index definitions |
| `npm run check-indexes` | reports whether each search index is READY and queryable (`-- --watch` to poll) |
| `npm run bootstrap:admin` | creates/updates the admin account from `server/.env` |
| `npm run migrate` | forward-migrates older documents to the category-collection and pack-size schemas (idempotent) |
| `npm run check-i18n` | diffs Tamil/Hindi/Telugu against English — missing keys, stale keys, mismatched `{placeholders}`, untranslated strings. No database needed. |
| `npm run translate-content` | re-derives the stored Tamil/Hindi/Telugu text for every existing product and category (`-- --dry-run` to preview, `-- --orders` to backfill old order snapshots). New listings are translated on save; this is for content created before the feature, or after the glossaries grow. |
| `npm run reset-db` | empties every collection + GridFS, keeping admins (`-- --all` wipes those too). Leaves search indexes intact. |
| `npm run e2e --workspace=server` | 151-assertion end-to-end test against a running server and the real cluster |
| `npm run build` | production build of all three apps |

## Verifying it actually works

With the server running:

```bash
npm run e2e --workspace=server
```

This drives the same HTTP API the three frontends use — phone/OTP auth, RBAC, product CRUD with a real image round-tripped through GridFS, public browsing, all three search modes, cart → checkout → fulfilment, stock accounting, reviews, the Fair Price Negotiator, aggregation dashboards, admin moderation, and RAG chat — then deletes everything it created. It's safe to run against the live database.
