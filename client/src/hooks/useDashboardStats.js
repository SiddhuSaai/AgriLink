import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

export function useDashboardStats() {
  const [stats, setStats] = useState(null)

  const refresh = useCallback(() => {
    return api.get("/stats/dashboard").then(setStats).catch(() => {})
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { stats, refresh }
}
