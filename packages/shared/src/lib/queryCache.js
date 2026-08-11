// A small stale-while-revalidate cache shared by all three apps.
//
// THE PROBLEM IT SOLVES
// Every data hook used to own its result in local `useState`. That state dies
// with the component, so navigating Marketplace -> ProductDetail -> back re-ran
// the whole fetch and re-showed the skeleton, even though the answer had been
// on screen a second earlier. Same for every sidebar tap in the farmer/admin
// apps. The two hooks that already worked well (useCategories, useBanners)
// had each hand-rolled a module-level `cache` + `inflight` pair; this is that
// same idea generalised once, with subscriptions so every mounted instance
// stays in sync instead of each holding its own copy.
//
// WHY NOT REACT QUERY / SWR
// One database, one stack, no new dependencies mid-event — and the whole
// surface we actually need (dedupe, staleTime, prefix invalidation, a purge
// hook for logout) is ~200 lines. Adding a library here would also mean
// wiring a provider into three separate app roots for behaviour we can get
// from a module-level Map.
//
// SHAPE
//   entries: Map<key, Entry>
//   Entry = { data, error, updatedAt, promise, listeners:Set, gcTimer }
// `data === undefined` means "never successfully loaded" — that's the only
// signal a caller needs to decide between a skeleton and a background refresh,
// so it's deliberately distinct from `null` (a legitimately empty result).

const entries = new Map()

// 30s covers the case this was built for — leaving a page and coming straight
// back — without ever showing a shopper a price that's minutes old. Anything
// longer-lived opts in explicitly per key (see queryKeys.js).
export const DEFAULT_STALE_TIME = 30_000

// How long an entry nobody is subscribed to survives before eviction. Long
// enough to cover a browse -> detail -> back round trip many times over,
// short enough that an abandoned tab isn't holding every list it ever saw.
const GC_TIME = 5 * 60_000

function getEntry(key) {
  let entry = entries.get(key)
  if (!entry) {
    entry = {
      data: undefined,
      error: undefined,
      updatedAt: 0,
      promise: null,
      listeners: new Set(),
      refetchers: new Set(),
      // Bumped by every direct write (setQueryData, clearCache). A fetch that
      // started before the bump refuses to overwrite what landed after it.
      writeSeq: 0,
      gcTimer: null,
    }
    entries.set(key, entry)
  }
  return entry
}

// Every read goes through a snapshot object that is only replaced when
// something actually changed. useSyncExternalStore compares snapshots by
// identity and will loop forever if handed a fresh object each call, so this
// caching of the snapshot is load-bearing, not an optimisation.
function snapshotOf(entry) {
  if (!entry.snapshot || entry.snapshotDirty) {
    entry.snapshot = {
      data: entry.data,
      error: entry.error,
      updatedAt: entry.updatedAt,
      validating: entry.promise !== null,
    }
    entry.snapshotDirty = false
  }
  return entry.snapshot
}

function emit(entry) {
  entry.snapshotDirty = true
  entry.listeners.forEach((fn) => fn())
}

function scheduleGc(entry, key) {
  if (entry.gcTimer) clearTimeout(entry.gcTimer)
  entry.gcTimer = setTimeout(() => {
    // Re-check rather than trusting the timer: a component may have
    // re-subscribed in the interval, and evicting under it would silently
    // turn its next render into a skeleton.
    const current = entries.get(key)
    if (current && current.listeners.size === 0 && !current.promise) entries.delete(key)
  }, GC_TIME)
  // Don't keep a Node/jsdom process alive purely for cache eviction.
  entry.gcTimer.unref?.()
}

export function subscribe(key, listener) {
  const entry = getEntry(key)
  entry.listeners.add(listener)
  if (entry.gcTimer) {
    clearTimeout(entry.gcTimer)
    entry.gcTimer = null
  }
  return () => {
    entry.listeners.delete(listener)
    if (entry.listeners.size === 0) scheduleGc(entry, key)
  }
}

export function getSnapshot(key) {
  return snapshotOf(getEntry(key))
}

// Age >= staleTime is stale, not age > staleTime. The difference only shows up
// at the boundary, and the boundary is the case that matters: `staleTime: 0`
// has to mean "always revalidate", but with a `>` comparison an entry written
// in this same millisecond has age 0, and `0 > 0` is false — so a zero stale
// time silently behaved like an infinite one.
export function isStale(key, staleTime = DEFAULT_STALE_TIME) {
  const entry = entries.get(key)
  if (!entry || entry.data === undefined) return true
  return Date.now() - entry.updatedAt >= staleTime
}

// Reads the cached value without subscribing or triggering a fetch. For code
// that wants to render instantly from whatever is already known (e.g. seeding
// a detail page from the list entry the user just tapped).
export function peek(key) {
  return entries.get(key)?.data
}

// Write a value straight into the cache. Two uses: priming (a list response
// already contains each item, so the per-item detail entries can be filled in
// for free) and optimistic updates (a mutation's own response body is newer
// than anything a refetch could return).
export function setQueryData(key, updater) {
  const entry = getEntry(key)
  const next = typeof updater === "function" ? updater(entry.data) : updater
  // A functional updater returning undefined means "I had nothing to patch" —
  // treat that as a no-op rather than blowing away a good cached value and
  // sending every subscriber back to a loading skeleton.
  if (next === undefined) return entry.data
  entry.data = next
  entry.error = undefined
  entry.updatedAt = Date.now()
  // Marks this entry as directly written, so any fetch already in flight knows
  // its answer is now older than what it would overwrite. See fetchQuery.
  entry.writeSeq = (entry.writeSeq || 0) + 1
  emit(entry)
  return next
}

// Fetch with request de-duplication. Concurrent callers for the same key share
// one in-flight promise — this is what stops a page that mounts six
// ProductRails from firing six identical requests.
export function fetchQuery(key, fetcher, { staleTime = DEFAULT_STALE_TIME, force = false } = {}) {
  const entry = getEntry(key)

  if (!force && entry.promise) return entry.promise
  // Strictly less-than, matching isStale above — see the note there for why
  // the boundary case is the one that matters.
  if (!force && entry.data !== undefined && Date.now() - entry.updatedAt < staleTime) {
    return Promise.resolve(entry.data)
  }

  // Snapshotted before the request goes out. If a mutation writes its own
  // authoritative response into this entry while the GET is in flight, the
  // GET's answer is stale by the time it lands — it was computed from a
  // pre-mutation database read. Concretely: open the cart page (GET /cart in
  // flight), immediately tap the quantity stepper, PUT returns the new cart
  // and setQueryData writes it, then the slow GET resolves and puts the old
  // quantity back on screen. The `entry.promise` guard below does not catch
  // this, because that request IS still the current one.
  const seenWriteSeq = entry.writeSeq || 0

  const promise = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      // A newer request may have landed while this one was in flight (the
      // classic out-of-order response race). Only the request still recorded
      // as current is allowed to write.
      if (entry.promise !== promise) return entry.data
      if ((entry.writeSeq || 0) !== seenWriteSeq) return entry.data
      entry.data = data
      entry.error = undefined
      entry.updatedAt = Date.now()
      return data
    })
    .catch((err) => {
      if (entry.promise !== promise) throw err
      entry.error = err
      // Deliberately keep `entry.data`. A background revalidation that fails
      // should leave what's on screen alone rather than replace a good list
      // with an error state — the caller gets `error` alongside `data` and
      // decides. First-ever load has data === undefined anyway, so a real
      // failure still surfaces as an error state there.
      throw err
    })
    .finally(() => {
      if (entry.promise === promise) {
        entry.promise = null
        emit(entry)
      }
    })

  entry.promise = promise
  emit(entry)
  return promise
}

// Mark matching entries stale and refetch the ones something is still watching.
//
// Prefix matching, not exact: `invalidate("products")` has to catch
// `products:list:{"category":"leafy-greens"}` and every other filter
// combination a shopper has browsed, which are unknowable at the call site of
// a farmer's "create listing" button. Keys are built by queryKeys.js so the
// prefixes are stable and greppable rather than ad-hoc strings.
export function invalidate(prefixes, { refetch = true } = {}) {
  const list = Array.isArray(prefixes) ? prefixes : [prefixes]
  entries.forEach((entry, key) => {
    if (!list.some((p) => key === p || key.startsWith(`${p}:`))) return
    // Stale regardless of staleTime. This has to happen BEFORE the refetchers
    // run: they deliberately don't force, so the zeroed timestamp is what
    // tells fetchQuery the entry needs refreshing.
    entry.updatedAt = 0
    entry.writeSeq = (entry.writeSeq || 0) + 1

    // Abandon any request that was ALREADY in flight when the mutation
    // happened. Without this the invalidation is silently defeated: the
    // refetchers call fetchQuery, which hands back the existing in-flight
    // promise (dedupe), and that request was issued *before* the write — so
    // the pre-mutation response lands and is treated as the fresh answer.
    // Dropping the reference makes the `entry.promise !== promise` guard in
    // fetchQuery reject its write, and leaves the slot free so the refetchers
    // below start a genuinely new request.
    entry.promise = null

    emit(entry)
    if (refetch) entry.refetchers.forEach((fn) => fn())
  })
}

// Registered by useQuery so `invalidate` can actively re-run the fetch for
// entries that are currently on screen, instead of only marking them stale and
// waiting for a remount that may never come — the user is looking at the page
// right now.
//
// A SET, not a single slot. Several components legitimately share one key (the
// storefront home mounts useCategories three times over: rail, drawer, product
// form). With one slot each registration overwrote the last, and the survivor's
// cleanup then cleared it — leaving a still-mounted component watching a key
// with no way to be refreshed, silently stuck on stale data.
//
// Calling every registered refetcher does NOT mean N requests: they call
// fetchQuery without `force`, so the first creates the in-flight promise and
// the rest are handed the same one. That is also exactly why they must not
// force — `refresh()`, the user-initiated path, is the only forcing caller.
export function registerRefetch(key, fn) {
  const entry = getEntry(key)
  entry.refetchers.add(fn)
  return () => entry.refetchers.delete(fn)
}

// Drop everything. Called on logout and on login — a second user on the same
// browser must never be handed the first user's cart, orders, addresses or
// admin lists, and "the entry is stale so it'll refetch" is not good enough
// because stale-while-revalidate renders the stale value first, on screen, to
// the wrong person.
//
// `refetch: false` purges without refilling — for logout, where the user is on
// their way out and every refill would just be a 401.
export function clearCache({ refetch = true } = {}) {
  entries.forEach((entry) => {
    if (entry.gcTimer) {
      clearTimeout(entry.gcTimer)
      entry.gcTimer = null
    }
    entry.data = undefined
    entry.error = undefined
    entry.updatedAt = 0
    // Abandoning the in-flight promise is a security step, not tidying: a GET
    // issued as the previous user, still in flight when they logged out, would
    // otherwise land in the cache afterwards. Dropping the reference makes the
    // `entry.promise !== promise` guard in fetchQuery reject its write.
    entry.promise = null
    entry.writeSeq = (entry.writeSeq || 0) + 1
    emit(entry)
  })

  // Entries are reset IN PLACE and their identity is deliberately kept. An
  // earlier version called entries.clear() here, which looked equivalent and
  // was catastrophic: subscribe() closes over the entry object it was given,
  // while getSnapshot() goes through getEntry() and would mint a *fresh* one
  // after the map was emptied. Every mounted component was then listening to a
  // detached object and reading from a new one, so no future write could ever
  // reach it — the component simply never re-rendered again. useQuery's fetch
  // effect doesn't re-run either (its deps didn't change), so a language
  // switch, which remounts nothing, left every list on screen frozen on a
  // skeleton for good. Verified by reproduction before the fix.
  //
  // Only entries nobody is watching are actually dropped, which is where the
  // memory would accumulate anyway.
  entries.forEach((entry, key) => {
    if (entry.listeners.size === 0) entries.delete(key)
  })

  if (!refetch) return

  // Whatever is still on screen has just been blanked, so refill it — otherwise
  // the user sits on skeletons until something happens to remount, which after
  // a language switch never comes.
  //
  // Deferred to a microtask, and that is a security property rather than a
  // scheduling detail. Callers change identity around this call:
  //
  //     logout()       { clearCache(); setToken(null) }
  //     startSession() { clearCache(); setToken(next) }
  //
  // Refetching synchronously would fire those requests BEFORE the token
  // changed — on logout, re-fetching the departing user's cart and orders with
  // their still-present token and writing them straight back into the cache we
  // just purged, which is precisely the leak this purge exists to prevent. A
  // microtask runs after the caller's synchronous body has finished, so the
  // new token (or none) is already in place. Doing it here rather than by
  // reordering the two call sites means a future auth path can't reintroduce
  // the bug by getting the order wrong.
  queueMicrotask(() => {
    entries.forEach((entry) => entry.refetchers.forEach((fn) => fn()))
  })
}

// Debug affordance — `window.__agrilinkCache()` in the console during the
// demo shows exactly what's cached and how old it is.
if (typeof window !== "undefined") {
  window.__agrilinkCache = () =>
    Object.fromEntries(
      [...entries.entries()].map(([key, e]) => [
        key,
        { hasData: e.data !== undefined, ageMs: e.updatedAt ? Date.now() - e.updatedAt : null, watchers: e.listeners.size },
      ])
    )
}
