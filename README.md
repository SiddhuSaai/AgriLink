<p align="center">
  <img src="apps/buyer/public/logo/agri_logo.png" alt="AgriLink" width="110" />
</p>

<h1 align="center">AgriLink</h1>
<p align="center"><strong>The farmer-to-buyer marketplace that puts MongoDB Atlas at the center — not the side.</strong></p>

<p align="center">
  <img alt="MERN" src="https://img.shields.io/badge/Stack-MERN-2ea44f?style=for-the-badge">
  <img alt="MongoDB Atlas" src="https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/Frontend-React%20%2B%20Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black">
  <img alt="Node" src="https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-339933?style=for-the-badge&logo=node.js&logoColor=white">
</p>

<p align="center">
  <img alt="Local AI" src="https://img.shields.io/badge/AI-100%25%20Local%2C%20Zero%20API%20Key-6f42c1?style=flat-square">
  <img alt="Languages" src="https://img.shields.io/badge/Languages-EN%20%C2%B7%20TA%20%C2%B7%20HI%20%C2%B7%20TE-orange?style=flat-square">
  <img alt="Apps" src="https://img.shields.io/badge/Apps-Farmer%20%C2%B7%20Buyer%20%C2%B7%20Admin-informational?style=flat-square">
</p>

<p align="center">Built end-to-end by a two-person team for the <strong>DSCE × SmartBridge — MongoDB Tech-Odyssey Hackathon</strong>.</p>

---

## 🔗 Live Demo

| App | Who it's for | Live URL |
|---|---|---|
| 🧑‍🌾 **Farmer App** | List produce, manage orders, sales dashboard |  *https://agri-link-farmer.vercel.app/* |
| 🛒 **Buyer Storefront** | Browse, search, cart, checkout, offers |  *https://agri-link-buyer.vercel.app/* |
| 🛡️ **Admin Panel** | Verify farmers, moderate listings, platform stats |  *https://agri-link-admin.vercel.app/* |

> All three are independent deployments of the same codebase, sharing one MongoDB Atlas cluster and one Express API.

---

## 🌾 The Problem

Farmers routinely lose a large share of their margin to layers of middlemen before their produce ever reaches a buyer. On the other side, retailers, wholesalers and everyday consumers have no transparent, direct way to discover what's actually available, fresh, and fairly priced near them. The result: **farmers under-earn, buyers over-pay, and neither side trusts the price they're seeing.**

AgriLink removes the middlemen. It's a digital marketplace that connects farmers directly with buyers — with real accounts, real listings, real orders, and a genuinely transparent price story on every product — built entirely on the MERN stack and engineered to push MongoDB Atlas far past basic CRUD.

## 💡 What AgriLink Actually Does

- **Farmers** list produce with real pack-size variants (e.g. *"1 kg – ₹50"* and *"5 kg – ₹220"* as separate, independently-stocked items), a full **Crop Passport** (harvest date, irrigation method, fertilizer, pesticide status, certification, shelf life) for provenance transparency, and photos stored in MongoDB itself via GridFS.
- **Buyers** browse a public, no-login storefront (login is only required to actually buy), search in natural language ("organic tomatoes"), filter by category and price, negotiate a fair price on any listing, check out through a real multi-document transaction, and track their order live as the farmer updates it — no page refresh needed.
- **Admins** verify farmers, moderate listings, manage the category taxonomy and marketing banners, run real promo codes, curate the AI assistant's knowledge base, and see platform-wide analytics — all from a role-locked panel that never touches user-facing routes.
- **Everyone** gets the entire experience in **English, தமிழ், हिन्दी, and తెలుగు** — including farmer-typed product titles and descriptions, translated automatically at write time.

Nothing here is a mockup. There is **no seed data anywhere** — every farmer, listing, order, review, category and knowledge-base article in this codebase's demo state was created through the real UI by a real account, exactly the way a judge or a real user would create it.

---

## 🏆 Why AgriLink Should Win

**1. It treats "MongoDB Atlas" as the actual product, not a checkbox.**
Most hackathon marketplaces use MongoDB as a place to `.find()` and `.save()` documents. AgriLink runs on 10 distinct Atlas capabilities simultaneously, in the *same* documents, for the *same* features — see the matrix below. The pitch line is literal: **one database, everything.**

**2. The AI features are real, and they're honest about their limits.**
The Fair Price Negotiator doesn't hallucinate a number — it's a live `$avg` aggregation over comparable listings, and when there isn't enough data it *says so* instead of projecting false confidence. The Farming Assistant is a real retrieval-augmented pipeline over an admin-curated knowledge base — not a wrapper around someone else's API.

**3. Zero external AI dependency means zero demo risk.**
Embeddings and answer generation both run **locally** (`@xenova/transformers`, no API key, no internet round trip after the model downloads once). Nothing in the live demo path can be rate-limited, cost money, or go down mid-presentation.

**4. It's built for the people who'll actually use it.**
A farmer or buyer in a tier-2/tier-3 district often can't read English comfortably. AgriLink's language picker is the *first screen* of the app, written entirely in each language's own script — and that commitment goes all the way down to farmer-typed product listings, not just button labels.

**5. Full CRUD, real auth, real RBAC, genuinely responsive UI — the required checklist, done properly.**
Phone + OTP login for farmers/buyers (matching how this demographic actually signs up), email + password for admin, server-side role enforcement on every route, and a UI that was verified at mobile, tablet, and desktop breakpoints — not just designed for one.

**6. Built by a two-person team, in one ~18.5-hour sitting.**
Three independently deployable frontends, one backend, one database, shipped end-to-end — including the depth of the MongoDB feature list below — in a single overnight hackathon window.

---

## 🧰 Tech Stack

**MERN, no substitutions:**

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, Tailwind CSS v3, React Router |
| Backend | Node.js + Express |
| Database | MongoDB Atlas (M0 free tier) via Mongoose |
| Auth | JWT + bcrypt, phone/OTP (farmer & buyer) and email/password (admin) |
| File storage | GridFS (product photos, category & banner images, knowledge-base uploads) |
| AI / ML | `@xenova/transformers` (`all-MiniLM-L6-v2`, 384-dim, runs locally in Node — **no API key**) |
| Real-time | MongoDB Change Streams → Server-Sent Events |
| i18n | Hand-rolled engine (`Intl.PluralRules`/`NumberFormat`), 4 languages, glossary-based content translation |

**Why no external AI API?** A deliberate engineering call, not a limitation — see [Why AgriLink Should Win](#-why-agrilink-should-win) above. A pluggable Gemini path exists in the code but is never relied on for the live product.

---

## 🍃 MongoDB Atlas Feature Matrix

The actual differentiator. Everything below is **live and verified**, not aspirational:

| Feature | Where it's used |
|---|---|
| **Atlas Vector Search** (`$vectorSearch`) | Product semantic search + Farming Assistant retrieval |
| **Atlas Search** (`$search`, fuzzy full-text) | Product keyword search, multilingual (Tamil/Hindi/Telugu keyword matching mapped into the same index) |
| **Hybrid search (vector + text, Reciprocal Rank Fusion)** | Marketplace search bar, transparently blending both signals |
| **GridFS** | Product photos, category & banner images, uploaded knowledge-base files — byte-identical round trips |
| **Change Streams → Server-Sent Events** | Live order-status updates, live farmer offer feed, no polling |
| **Aggregation pipeline (`$facet`)** | Farmer sales dashboard, admin platform-wide stats — one round trip each |
| **Aggregation pipeline (`$avg` / `$group` / `$unwind`)** | AI Fair Price Negotiator — real category & farmer price comparables, computed live |
| **Multi-document ACID transactions** | Checkout (order creation + stock decrement + cart clear + coupon redemption, atomically) |
| **TTL index** | Self-expiring OTP login codes |
| **Positional array updates (`$[v]` + `arrayFilters`)** | Per-variant stock moves, guarded by `$elemMatch` as a compare-and-set so two buyers can never oversell the same unit |

All of it fits inside a **free M0 cluster** — including the hard 3-search-index-per-cluster cap, which AgriLink's index design respects by design rather than by luck.

---

## 🤖 AI Features (100% Local, Zero API Key)

| Feature | How it actually works |
|---|---|
| **Smart Search & Filters** | Plain Mongo filters (category, price) combined with hybrid vector + text search for natural-language queries like *"pesticide-free tomatoes."* |
| **AI Farming Assistant** | A real RAG pipeline — chunked, locally-embedded, vector-indexed knowledge base curated by the admin, cited answers, zero hallucinated sourcing. |
| **AI Fair Price Negotiator** | A buyer proposes a price; the server computes a fair-price suggestion via live MongoDB aggregation (category average, farmer average, bulk-quantity heuristic) and explains its reasoning in plain language — never a model call, never a guess dressed up as confidence. |
| **Crop Passport** | Not AI — structured, farmer-entered provenance data (harvest date, irrigation, fertilizer, pesticide status, certification, freshness computed at render time) proving the "one database, everything" philosophy extends beyond search. |

---

## 🌍 Multilingual, Down to the Product Listing

English, தமிழ் (Tamil), हिन्दी (Hindi), and తెలుగు (Telugu) — everywhere, not just the chrome:

- The **UI** is translated via a hand-rolled i18n engine (~810 keys × 4 languages) with correct CLDR pluralization for all four languages.
- **Farmer-authored content** (product titles, descriptions, pack labels, category names) is translated automatically at write time using a curated local glossary — deterministic, instant, free, and impossible to rate-limit or take down mid-demo.
- **Search works across languages in both directions**: a Tamil query is expanded with its English equivalent for vector search, while the stored Tamil text is mapped straight into the same Atlas Search index — no second index slot needed.
- The language picker is the **first screen** a new visitor sees, with every option written only in its own script.

---

## 🏗️ Architecture

Three independently deployable frontends, one shared backend, one MongoDB Atlas cluster:

```mermaid
graph TD
    subgraph Frontends["Three independent React + Vite apps"]
        F["🧑‍🌾 Farmer App<br/>listings · orders · sales dashboard"]
        B["🛒 Buyer App<br/>storefront · cart · checkout · offers"]
        A["🛡️ Admin App<br/>moderation · categories · coupons · stats"]
    end

    S["packages/shared<br/>design system · hooks · i18n engine"]
    F -.-> S
    B -.-> S
    A -.-> S

    F --> API["Express REST API<br/>JWT auth · RBAC · one codebase"]
    B --> API
    A --> API

    API --> DB[("MongoDB Atlas M0<br/>Vector Search · Atlas Search · GridFS<br/>Change Streams · Transactions · TTL")]
    API --> LLM["Local AI<br/>@xenova/transformers<br/>zero external API key"]
```

- **`packages/shared`** is not an npm package — each app's Vite config aliases straight into its source, so shared UI/hooks/i18n stay in perfect sync without a publish step.
- **One backend, one database, three CORS-allowed origins** — the API and the data layer are never duplicated per app.

---

## 📁 Project Structure

```
AgriLink/
├── server/                Express + MongoDB API shared by all three apps
│   └── src/
│       ├── models/         User, Product, Cart, Order, Review, Offer, Coupon, Banner, Category …
│       ├── controllers/     one pair per resource, admin routes physically separate
│       ├── lib/             embeddings, RAG, hybrid product search, GridFS, fair-price aggregation, i18n glossary engine
│       └── i18n/            server-composed prose + content-translation glossaries (ta/hi/te)
├── packages/shared/src/    design system, hooks (the shared query-cache), i18n engine, reusable pages
└── apps/
    ├── farmer/             listings, incoming orders, offers, sales dashboard
    ├── buyer/               public storefront, cart, checkout, orders, reviews
    └── admin/               farmer verification, moderation, categories, banners, coupons, KB, stats
```

---

## 🚀 Getting Started

**1. Create a free MongoDB Atlas cluster** (M0 tier) at [cloud.mongodb.com](https://cloud.mongodb.com). Allow network access from `0.0.0.0/0` for local development, and copy the connection string.

> **Atlas Search index budget:** M0 allows only **3** Atlas Search / Vector Search indexes cluster-wide, and AgriLink uses all three. If you've loaded Atlas's sample datasets, drop `sample_mflix`'s search index first or index creation will report the cap and skip one.

**2. Install everything:**
```bash
npm run install:all
```

**3. Configure the server:**
```bash
cp server/.env.example server/.env
```
Fill in `MONGODB_URI`, a random `JWT_SECRET`, and `ADMIN_EMAIL` / `ADMIN_PASSWORD`. No AI API key is needed — embeddings and answer generation both run locally.

**4. Create the Atlas Search + Vector Search indexes:**
```bash
npm run create-indexes
npm run check-indexes -- --watch   # takes 1-2 minutes on Atlas's side
```

**5. Bootstrap the one admin account:**
```bash
npm run bootstrap:admin
```

**6. Run everything:**
```bash
npm run dev
```
Server → `http://localhost:4000` · Farmer → `:5173` · Buyer → `:5174` · Admin → `:5175`

The platform starts **completely empty** — sign up as a farmer or buyer with any Indian mobile number (OTP is shown on screen in demo mode), log into the admin app with your bootstrapped credentials, create a category, and start listing.

### Verifying it actually works

```bash
npm run e2e --workspace=server
```
A 150+ assertion end-to-end suite that drives the same HTTP API the three frontends use — auth, RBAC, product CRUD with a real GridFS image round trip, all three search modes, cart → checkout → fulfilment, stock accounting, the Fair Price Negotiator, aggregation dashboards, admin moderation, and RAG chat — then cleans up everything it created. Safe to run against the live cluster.

---

## 👥 Team

Built by **Saai Siddharth T** ([@SiddhuSaai](https://github.com/SiddhuSaai)) — core development — and **Jacab Welvin Antony**, for the **DSCE × SmartBridge MongoDB Tech-Odyssey Hackathon**.

---

<p align="center"><strong>One database. Every feature. Four languages. Zero external AI dependency.</strong></p>
