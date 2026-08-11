import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

export function useAdminStats() {
  const [stats, setStats] = useState(null)

  const refresh = useCallback(() => {
    return api.get("/admin/stats").then(setStats).catch(() => {})
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { stats, refresh }
}
