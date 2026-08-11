import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate, setQueryData } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// The cart now lives in the shared query cache under a single key, which
// replaces the `agrilink:cart-updated` window event this hook used to
// broadcast. That event existed purely because every useCart() instance kept
// its own copy of the cart in local state, so a quick-add from a ProductCard
// had no way to reach StoreShell's header badge except by shouting at the
// window and making every listener re-fetch. One cache entry with subscribers
// gets the same result without the round trip: `setQueryData` below updates
// the entry from the mutation's own response body, and every mounted instance
// — badge, cart page, product page — re-renders from it.
//
// The cached value is `{...cart, summary}` — the cart document's own fields
// (items, owner, couponCode, …) merged with the server's computed summary
// (subtotal, savings, coupon validity, issues, total) as one flat object. That
// merge is deliberate: every existing consumer that only ever read `cart.items`
// (StoreShell's badge, ProductCard/ProductDetail's quick-add) keeps working
// completely unchanged, while anything that also wants the summary just reads
// `cart.summary` off the same object instead of a second cache entry that
// would need to be kept in sync with this one on every mutation.
//
// enabled=false still skips the fetch-on-mount, for callers that only mutate
// (ProductCard's quick-add) or whose user isn't logged in yet (StoreShell on
// the public storefront). Such an instance now stays in sync anyway rather
// than being deliberately deaf, because writes go to the shared entry.
export function useCart(enabled = true) {
  const { data, error, loading, refresh } = useQuery(
    qk.cartRoot(),
    () => api.get("/cart").then(({ cart, summary }) => ({ ...cart, summary })),
    { enabled, staleTime: STALE.cart }
  )

  // Every mutation returns the full updated cart + summary, so the response is
  // written straight into the cache instead of triggering a refetch to ask the
  // server what it just told us. This is what makes the quantity stepper and
  // the coupon apply/remove buttons feel immediate.
  const applyCart = useCallback(({ cart, summary }) => {
    const merged = { ...cart, summary }
    setQueryData(qk.cartRoot(), merged)
    return merged
  }, [])

  const addItem = useCallback(
    async (productId, quantity = 1, variantId) => {
      // A cart line is a (product, variant) pair — the same product can appear
      // twice at different pack sizes. Passing no variantId is legitimate and
      // means "the cheapest pack size", which is what a grid card's quick-add
      // button wants (it advertised that price).
      const result = await api.post("/cart/items", { productId, variantId, quantity })
      applyCart(result)
    },
    [applyCart]
  )

  const updateItem = useCallback(
    async (productId, variantId, quantity) => {
      const result = await api.put(`/cart/items/${productId}/${variantId}`, { quantity })
      applyCart(result)
    },
    [applyCart]
  )

  const removeItem = useCallback(
    async (productId, variantId) => {
      const result = await api.del(`/cart/items/${productId}/${variantId}`)
      applyCart(result)
    },
    [applyCart]
  )

  const clear = useCallback(async () => {
    await api.del("/cart")
    // DELETE /cart returns no body, so there's nothing to write in — mark the
    // entry stale instead and let whoever is watching re-read it. Patching a
    // locally-emptied cart in would be guessing at server state.
    invalidate(qk.cart)
  }, [])

  // Validated and re-priced server-side against the CURRENT subtotal every
  // time — see cart.controller.js. Neither of these trusts anything the
  // client computed; they just relay what the buyer typed and render back
  // whatever the server decided it's worth.
  //
  // Both return the merged {...cart, summary} object (applyCart's own return
  // value) rather than void — Cart.jsx's success toast wants to say exactly
  // how much the coupon saved, and that number only exists in THIS response,
  // not in whatever `summary` the calling component closed over before the
  // await (React hasn't re-rendered with the new cache value yet at that point).
  const applyCoupon = useCallback(
    async (code) => {
      const result = await api.post("/cart/coupon", { code })
      return applyCart(result)
    },
    [applyCart]
  )

  const removeCoupon = useCallback(async () => {
    const result = await api.del("/cart/coupon")
    return applyCart(result)
  }, [applyCart])

  return {
    cart: data || null,
    // Convenience accessor — `cart.summary` works too, this just saves every
    // call site the `data?.summary` dance.
    summary: data?.summary || null,
    loading,
    error,
    refresh,
    addItem,
    updateItem,
    removeItem,
    clear,
    applyCoupon,
    removeCoupon,
  }
}
