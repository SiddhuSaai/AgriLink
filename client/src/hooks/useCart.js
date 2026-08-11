import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

export function useCart() {
  const [cart, setCart] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const refresh = useCallback(() => {
    return api
      .get("/cart")
      .then(({ cart }) => setCart(cart))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const addItem = useCallback(async (productId, quantity = 1) => {
    setError("")
    const { cart } = await api.post("/cart/items", { productId, quantity })
    setCart(cart)
  }, [])

  const updateItem = useCallback(async (productId, quantity) => {
    setError("")
    const { cart } = await api.put(`/cart/items/${productId}`, { quantity })
    setCart(cart)
  }, [])

  const removeItem = useCallback(async (productId) => {
    setError("")
    const { cart } = await api.del(`/cart/items/${productId}`)
    setCart(cart)
  }, [])

  const clear = useCallback(async () => {
    setError("")
    await api.del("/cart")
    setCart((c) => (c ? { ...c, items: [] } : c))
  }, [])

  return { cart, loading, error, refresh, addItem, updateItem, removeItem, clear }
}
