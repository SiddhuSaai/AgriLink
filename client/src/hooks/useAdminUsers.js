import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

export function useAdminUsers(role) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    setLoading(true)
    const q = role ? `?role=${role}` : ""
    return api
      .get(`/admin/users${q}`)
      .then(({ users }) => setUsers(users))
      .finally(() => setLoading(false))
  }, [role])

  useEffect(() => {
    refresh()
  }, [refresh])

  const verifyFarmer = useCallback(
    async (id, verified) => {
      await api.put(`/admin/users/${id}/verify`, { verified })
      await refresh()
    },
    [refresh]
  )

  return { users, loading, refresh, verifyFarmer }
}
