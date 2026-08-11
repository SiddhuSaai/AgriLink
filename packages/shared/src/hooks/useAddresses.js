import { useCallback } from "react"
import { api } from "../lib/api.js"
import { setQueryData } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// The buyer's address book. Every mutation endpoint returns the whole list
// back (see server/src/controllers/addresses.controller.js — the exclusive
// "set default" and the delete-reassigns-default rule both mean a single-item
// response would be a lie), so each write is applied straight to the cache
// with no follow-up GET. Checkout and Profile both read this key, so adding an
// address in one is immediately visible in the other.
export function useAddresses(enabled = true) {
  const { data, error, loading, refresh } = useQuery(
    qk.addressList(),
    () => api.get("/addresses").then(({ addresses }) => addresses),
    { enabled, staleTime: STALE.addresses }
  )

  const apply = useCallback((addresses) => setQueryData(qk.addressList(), addresses), [])

  const createAddress = useCallback(
    async (address) => {
      const { addresses } = await api.post("/addresses", address)
      apply(addresses)
    },
    [apply]
  )

  const updateAddress = useCallback(
    async (id, address) => {
      const { addresses } = await api.put(`/addresses/${id}`, address)
      apply(addresses)
    },
    [apply]
  )

  const setDefaultAddress = useCallback(
    async (id) => {
      const { addresses } = await api.put(`/addresses/${id}/default`, {})
      apply(addresses)
    },
    [apply]
  )

  const removeAddress = useCallback(
    async (id) => {
      const { addresses } = await api.del(`/addresses/${id}`)
      apply(addresses)
    },
    [apply]
  )

  return { addresses: data || [], loading, error, refresh, createAddress, updateAddress, setDefaultAddress, removeAddress }
}
