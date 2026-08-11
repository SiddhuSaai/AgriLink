import { useCallback, useEffect, useRef, useSyncExternalStore } from "react"
import {
  DEFAULT_STALE_TIME,
  fetchQuery,
  getSnapshot,
  invalidate,
  isStale,
  registerRefetch,
  setQueryData,
  subscribe,
} from "../lib/queryCache.js"

// The one read primitive every data hook in the app is built on.
//
// Contract, and the reason each part exists:
//   data       — whatever the cache holds for `key`, shared with every other
//                mounted hook on the same key. Present immediately on a
//                remount, which is the whole point.
//   loading    — ONLY true when there is nothing to show yet. A revalidation
//                of data already on screen must not re-raise a skeleton; that
//                flash is indistinguishable from a real reload to a user and
//                is exactly the bug this system exists to remove.
//   validating — true whenever a request is in flight, for a subtle spinner
//                if a page wants one. Most don't.
//   refresh()  — force a fetch, ignoring staleTime. Never rejects (see below).
//
// `fetcher` is intentionally NOT a dependency. Callers write it inline
// (`() => api.get(...)`) so its identity changes every render; depending on it
// would refetch on every render forever. It's held in a ref and always called
// at its latest version, so it still closes over fresh props. `key` is the
// only thing that identifies a request — that's the discipline queryKeys.js
// enforces.
export function useQuery(key, fetcher, options = {}) {
  const {
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    // Show the previous key's data while a new key loads. Right for a
    // search-as-you-type box (the list shouldn't blink between keystrokes),
    // wrong for the admin's status tabs (rendering the Pending rows under the
    // Verified heading states something false), so it's opt-in.
    keepPreviousData = false,
    onSuccess,
  } = options

  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const onSuccessRef = useRef(onSuccess)
  onSuccessRef.current = onSuccess

  // A disabled query still needs a stable, unique key to subscribe to;
  // funnelling every disabled hook onto one shared "" entry would make them
  // notify each other. Prefixing keeps them isolated and, since nothing ever
  // writes to a `disabled:` key, permanently empty.
  const activeKey = enabled && key ? key : `disabled:${key || "none"}`

  const subscribeToKey = useCallback((listener) => subscribe(activeKey, listener), [activeKey])
  const readSnapshot = useCallback(() => getSnapshot(activeKey), [activeKey])
  const snapshot = useSyncExternalStore(subscribeToKey, readSnapshot, readSnapshot)

  const run = useCallback(
    (force = false) => {
      if (!enabled || !key) return Promise.resolve(undefined)
      return fetchQuery(key, () => fetcherRef.current(), { staleTime, force })
        .then((data) => {
          onSuccessRef.current?.(data)
          return data
        })
        // Swallowed on purpose. The error is already recorded on the cache
        // entry and surfaces through `error` below; letting it escape here
        // would make every mutation that awaits a refresh report failure for
        // a write that actually succeeded, and would log an unhandled
        // rejection for a background revalidation nobody asked about.
        .catch(() => undefined)
    },
    [enabled, key, staleTime]
  )

  // Fetch on mount and whenever the key changes. `isStale` means a remount
  // inside the stale window is a pure cache read with no network at all —
  // the navigate-away-and-back case.
  useEffect(() => {
    if (!enabled || !key) return
    if (isStale(key, staleTime)) run()
  }, [enabled, key, staleTime, run])

  // Let a cross-hook invalidation actively re-run this fetch while the page is
  // on screen, rather than only marking the entry stale and hoping for a
  // remount that isn't coming.
  // Note this registers a NON-forcing refetch. `invalidate` zeroes the entry's
  // timestamp first, so a plain run() already goes to the network — and going
  // through the normal path means several components sharing one key collapse
  // into a single request instead of each forcing its own. See registerRefetch.
  useEffect(() => {
    if (!enabled || !key) return
    return registerRefetch(key, () => run())
  }, [enabled, key, run])

  // Only tracked when the caller actually opted in. Writing a ref during render
  // is impure — a render React throws away still mutates it — so it's kept
  // behind the flag rather than paid for by every hook in the app. Safe here
  // because the value is a pure function of the snapshot we just read, so a
  // discarded render can only ever write what a later one would write anyway.
  const previousRef = useRef(undefined)
  if (keepPreviousData && snapshot.data !== undefined) previousRef.current = snapshot.data

  let data = snapshot.data
  if (data === undefined && keepPreviousData) data = previousRef.current

  const hasData = data !== undefined
  // Strings, not Error objects — every page in the app already renders `error`
  // straight into JSX, and an Error there renders as nothing.
  const error = snapshot.error ? snapshot.error.message || String(snapshot.error) : ""

  return {
    data,
    error,
    loading: enabled && !hasData && !snapshot.error,
    validating: snapshot.validating,
    isCached: hasData && !snapshot.validating,
    updatedAt: snapshot.updatedAt,
    refresh: useCallback(() => run(true), [run]),
    // Escape hatch for optimistic updates: a mutation whose response body
    // already contains the new state writes it straight in rather than paying
    // for a round trip to learn what it just sent.
    mutate: useCallback((updater) => (key ? setQueryData(key, updater) : undefined), [key]),
  }
}

// Re-exported so a hook module only ever imports from here — one import line
// per hook instead of two, and one place to change if the store moves.
export { invalidate, setQueryData }
