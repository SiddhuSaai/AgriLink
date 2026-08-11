import { useState } from "react"
import { api } from "../lib/api.js"
import { useAuth } from "../context/AuthContext.jsx"

// Update/Delete over the current user themselves — rounds out User CRUD
// (Create = register, Read = AuthContext's /auth/me on load).
export function useProfile() {
  const { logout, updateUser } = useAuth()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const updateName = async (name) => {
    setSaving(true)
    setError("")
    try {
      const { user } = await api.put("/auth/me", { name })
      updateUser(user)
      return user
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setSaving(false)
    }
  }

  const deleteAccount = async () => {
    await api.del("/auth/me")
    logout()
  }

  return { saving, error, updateName, deleteAccount }
}
