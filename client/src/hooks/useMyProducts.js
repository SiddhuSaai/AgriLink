import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

function toFormData(fields, images) {
  const formData = new FormData()
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) formData.append(key, value)
  })
  ;(images || []).forEach((file) => formData.append("images", file))
  return formData
}

// A farmer's own listings — full CRUD, including pending/rejected ones the
// public marketplace hides. Create/update take multipart form data (images).
export function useMyProducts() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const refresh = useCallback(() => {
    return api
      .get("/products/mine")
      .then(({ products }) => setProducts(products))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const create = useCallback(
    async (fields, images) => {
      setError("")
      await api.postForm("/products", toFormData(fields, images))
      await refresh()
    },
    [refresh]
  )

  const update = useCallback(
    async (id, fields, images) => {
      setError("")
      await api.putForm(`/products/${id}`, toFormData(fields, images))
      await refresh()
    },
    [refresh]
  )

  const remove = useCallback(
    async (id) => {
      setError("")
      await api.del(`/products/${id}`)
      await refresh()
    },
    [refresh]
  )

  return { products, loading, error, refresh, create, update, remove }
}
