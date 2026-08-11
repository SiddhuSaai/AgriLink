import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// Same endpoint for both roles — the server scopes by buyer vs farmer based on
// the caller's own role, this hook doesn't need to know which (mirrors
// useOrders.js). enabled=false skips the fetch-on-mount for an anonymous
// visitor on the now-public product page, whose request would just 401.
export function useOffers(enabled = true) {
  const { data, error, loading, refresh } = useQuery(
    qk.offerList(),
    () => api.get("/offers").then(({ offers }) => offers),
    { enabled, staleTime: STALE.offers }
  )

  // `variantId` is forwarded, not dropped. The server has always read it
  // (offers.controller.js `findVariant`) and treats its absence as "the
  // cheapest pack size" — so omitting it silently recorded every offer on a
  // multi-pack listing against the cheapest pack, whatever the buyer had
  // actually selected. The offer then carried the wrong `unit` and
  // `listedPrice`, and the Fair Price reasoning was computed against the wrong
  // comparable. Invisible while the offer form only ever showed one price;
  // obvious now the sheet names the pack it is bidding on.
  const createOffer = useCallback(async ({ productId, variantId, offeredPrice, quantity, deliveryAddress }) => {
    const { offer } = await api.post("/offers", { productId, variantId, offeredPrice, quantity, deliveryAddress })
    invalidate(qk.offers)
    return offer
  }, [])

  const updateStatus = useCallback(async (id, status) => {
    await api.put(`/offers/${id}/status`, { status })
    // Accepting an offer creates a real Order and decrements stock — the same
    // blast radius as a checkout, not just an offer-list change. See
    // server/src/controllers/offers.controller.js.
    invalidate([qk.offers, qk.orders, qk.products, qk.stats])
  }, [])

  return { offers: data || [], loading, error, refresh, createOffer, updateStatus }
}
