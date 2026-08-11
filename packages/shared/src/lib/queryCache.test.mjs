// Regression guards for the query cache. Plain Node, no test framework — run
// with `npm run test:cache` from the repo root.
//
// The cache is the one piece of this codebase whose bugs are invisible in the
// UI until they are catastrophic: a stale-but-plausible list looks identical to
// a correct one, and an orphaned subscriber looks like a slow network. Two of
// the cases below are bugs that actually shipped into this file and were caught
// here rather than by using the app:
//
//   §5  clearCache() used to call entries.clear(), which permanently detached
//       every mounted component from the cache (see the comment in clearCache).
//   §5b the fix for §5 refilled the cache synchronously, which fired those
//       requests with the OUTGOING user's token — re-importing their data into
//       the cache the logout had just purged. A fix's own regression.
//   §6  a slow in-flight GET used to overwrite a mutation's authoritative
//       response that landed while it was in the air.
//   §10 invalidate() was satisfied by a request issued BEFORE the mutation.
//
// .mjs so it runs regardless of the root package.json having no "type": "module".

import {
  clearCache,
  fetchQuery,
  getSnapshot,
  invalidate,
  isStale,
  peek,
  registerRefetch,
  setQueryData,
  subscribe,
} from "./queryCache.js"
import { qk } from "./queryKeys.js"

let passed = 0
let failed = 0
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function ok(name, condition) {
  if (condition) {
    passed++
    console.log("  ok   " + name)
  } else {
    failed++
    console.log("  FAIL " + name)
  }
}

function section(title) {
  console.log("\n" + title)
}

// ---------------------------------------------------------------------------
section("1. request de-duplication (React StrictMode double-mounts every effect)")
clearCache({ refetch: false }) // setup purge — no refill, so each section counts only its own
let calls = 0
const slow = () => {
  calls++
  return sleep(30).then(() => ["a"])
}
await Promise.all([fetchQuery("k1", slow), fetchQuery("k1", slow), fetchQuery("k1", slow)])
ok("3 concurrent callers -> 1 network call", calls === 1)

// ---------------------------------------------------------------------------
section("2. staleTime — the navigate-away-and-back case does no I/O at all")
calls = 0
await fetchQuery("k1", slow, { staleTime: 10_000 })
ok("a remount inside the stale window makes 0 requests", calls === 0)
ok("isStale() false while fresh", isStale("k1", 10_000) === false)
// staleTime 0 must mean "always revalidate"; a `>` comparison silently made it
// mean the opposite, because an entry written this millisecond has age 0.
ok("staleTime 0 means always stale", isStale("k1", 0) === true)

// ---------------------------------------------------------------------------
section("3. stale-while-revalidate — never re-show a skeleton over live data")
calls = 0
const revalidating = fetchQuery("k1", slow, { staleTime: 0 })
ok("previous data is still readable during the refetch", getSnapshot("k1").data?.[0] === "a")
ok("validating flag is set", getSnapshot("k1").validating === true)
await revalidating
ok("the refetch actually happened", calls === 1)

// ---------------------------------------------------------------------------
section("4. a failed revalidation must not wipe good data")
await fetchQuery("k1", () => Promise.reject(new Error("network down")), { force: true }).catch(() => {})
ok("data survives the error", getSnapshot("k1").data?.[0] === "a")
ok("error is exposed alongside it", getSnapshot("k1").error?.message === "network down")

// ---------------------------------------------------------------------------
section("5. clearCache() must not orphan a still-mounted subscriber")
clearCache({ refetch: false }) // setup purge — no refill, so each section counts only its own
let notified = 0
let refetched = 0
subscribe(qk.cartRoot(), () => notified++)
registerRefetch(qk.cartRoot(), () => refetched++)
await fetchQuery(qk.cartRoot(), () => Promise.resolve({ items: [1] }))

const notifiedBeforePurge = notified
clearCache()
ok("data is gone after the purge (no cross-user leak)", peek(qk.cartRoot()) === undefined)
ok("the subscriber was notified of the purge", notified > notifiedBeforePurge)

await sleep(0) // the refill is deferred to a microtask — see §5b for why
ok("watched entries are refetched, so the page refills itself", refetched === 1)

const notifiedBeforeRefill = notified
await fetchQuery(qk.cartRoot(), () => Promise.resolve({ items: [2] }))
ok("a LATER write still reaches the subscriber", notified > notifiedBeforeRefill)
ok("...and the new value is readable", JSON.stringify(peek(qk.cartRoot())) === '{"items":[2]}')

// ---------------------------------------------------------------------------
section("5b. the purge's refill must run AFTER the caller swaps identity")
// AuthContext does `clearCache(); setToken(...)`. A synchronous refill would
// fire requests carrying the OUTGOING user's token and write their data right
// back into the cache we just purged — reintroducing the exact cross-user leak.
clearCache({ refetch: false })
let tokenNow = "user-A-token"
const tokensSeen = []
subscribe(qk.orderList(), () => {})
registerRefetch(qk.orderList(), () => tokensSeen.push(tokenNow))
await fetchQuery(qk.orderList(), () => Promise.resolve(["A's order"]))

clearCache() // ...mid-logout
tokenNow = null // ...the caller's very next synchronous statement
ok("refill has not fired yet (still inside the caller's body)", tokensSeen.length === 0)
await sleep(0)
ok("refill fired once the microtask ran", tokensSeen.length === 1)
ok("...and it saw the NEW identity, not the departing user's token", tokensSeen[0] === null)

section("5c. logout purges without refilling at all")
clearCache({ refetch: false })
tokensSeen.length = 0
await fetchQuery(qk.orderList(), () => Promise.resolve(["x"]))
clearCache({ refetch: false })
await sleep(0)
ok("refetch:false issues no requests", tokensSeen.length === 0)
ok("...and the data is still gone", peek(qk.orderList()) === undefined)

// ---------------------------------------------------------------------------
section("6. an in-flight GET must not clobber a mutation that landed after it")
clearCache({ refetch: false }) // setup purge — no refill, so each section counts only its own
const unsub = subscribe(qk.cartRoot(), () => {})
const slowGet = fetchQuery(qk.cartRoot(), () => sleep(60).then(() => ({ items: ["OLD"] })))
await sleep(10)
setQueryData(qk.cartRoot(), { items: ["NEW"] }) // the PUT's authoritative response
await slowGet
ok("the mutation's value survives the slow GET", JSON.stringify(peek(qk.cartRoot())) === '{"items":["NEW"]}')
unsub()

clearCache({ refetch: false }) // setup purge — no refill, so each section counts only its own
await fetchQuery(qk.cartRoot(), () => Promise.resolve({ items: ["FRESH"] }))
ok("an unraced fetch still writes normally", JSON.stringify(peek(qk.cartRoot())) === '{"items":["FRESH"]}')

// ---------------------------------------------------------------------------
section("7. prefix invalidation reaches every filter combination a user browsed")
clearCache({ refetch: false }) // setup purge — no refill, so each section counts only its own
await fetchQuery(qk.productList({ category: "leafy-greens" }), () => Promise.resolve([1]))
await fetchQuery(qk.productList({ q: "tomato" }), () => Promise.resolve([2]))
await fetchQuery(qk.productDetail("abc"), () => Promise.resolve({ _id: "abc" }))
await fetchQuery(qk.productSearch("tomato"), () => Promise.resolve({ hybrid: [] }))
await fetchQuery(qk.cartRoot(), () => Promise.resolve({ items: [] }))
invalidate(qk.products, { refetch: false })
ok("products:list:{category}", isStale(qk.productList({ category: "leafy-greens" }), 60_000))
ok("products:list:{q}", isStale(qk.productList({ q: "tomato" }), 60_000))
ok("products:detail:abc", isStale(qk.productDetail("abc"), 60_000))
ok("products:search:tomato (nested under the products prefix on purpose)", isStale(qk.productSearch("tomato"), 300_000))
ok("cart is NOT touched by a products invalidation", !isStale(qk.cartRoot(), 60_000))

// ---------------------------------------------------------------------------
section("8. key construction — two spellings of one query must not be two requests")
ok("filter order does not matter", qk.productList({ q: "a", category: "b" }) === qk.productList({ category: "b", q: "a" }))
ok("empty filters collapse to the no-filter key", qk.productList({ q: "", category: undefined, minPrice: "" }) === qk.productList({}))
ok(
  "admin '' and undefined tabs share a key, but never the 'pending' tab's",
  qk.adminProductList("") === qk.adminProductList(undefined) && qk.adminProductList("") !== qk.adminProductList("pending")
)

// ---------------------------------------------------------------------------
section("9. several components on ONE key (the storefront mounts useCategories 3x)")
clearCache({ refetch: false }) // setup purge — no refill, so each section counts only its own
let requests = 0
const catFetcher = () => {
  requests++
  return sleep(20).then(() => ["cat"])
}
const unsubs = []
const unregs = []
for (let i = 0; i < 3; i++) {
  unsubs.push(subscribe(qk.categoryList(), () => {}))
  unregs.push(registerRefetch(qk.categoryList(), () => fetchQuery(qk.categoryList(), catFetcher, { staleTime: 300_000 })))
}
await fetchQuery(qk.categoryList(), catFetcher, { staleTime: 300_000 })
ok("initial mount -> 1 request, not 3", requests === 1)

requests = 0
invalidate(qk.categoryList())
await sleep(40)
ok("invalidate with 3 registered refetchers -> still 1 request", requests === 1)

// The refetcher registry is a Set, not a single slot: with one slot each
// registration overwrote the last, and the survivor's cleanup then cleared it,
// leaving a mounted component that could never be refreshed.
unregs.pop()()
unsubs.pop()()
requests = 0
invalidate(qk.categoryList())
await sleep(40)
ok("survivors still refetch after one of them unmounts", requests === 1)

unregs.forEach((u) => u())
unsubs.forEach((u) => u())
requests = 0
invalidate(qk.categoryList())
await sleep(40)
ok("nothing on screen -> no request fired", requests === 0)
ok("...but the entry is still marked stale for the next mount", isStale(qk.categoryList(), 300_000))

// ---------------------------------------------------------------------------
section("10. invalidate() must not be satisfied by a request issued before the write")
clearCache({ refetch: false }) // setup purge — no refill, so each section counts only its own
let issued = 0
const ordersFetcher = (label) => () => {
  issued++
  return sleep(40).then(() => [label])
}
const unsubOrders = subscribe(qk.orderList(), () => {})
registerRefetch(qk.orderList(), () => fetchQuery(qk.orderList(), ordersFetcher("AFTER"), { staleTime: 15_000 }))

// A GET /orders is already in flight, reflecting pre-mutation state...
const inFlight = fetchQuery(qk.orderList(), ordersFetcher("BEFORE"), { staleTime: 15_000 })
await sleep(10)
// ...then the farmer accepts an offer, which creates an order server-side.
invalidate(qk.orders)
await inFlight.catch(() => {})
await sleep(80)
ok("a genuinely new request was issued, not the in-flight one reused", issued === 2)
ok("the pre-mutation response did not win", JSON.stringify(peek(qk.orderList())) === '["AFTER"]')
unsubOrders()

// ---------------------------------------------------------------------------
console.log(`\n${failed === 0 ? "ALL PASS" : "FAILURES"}: ${passed} passed, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)
