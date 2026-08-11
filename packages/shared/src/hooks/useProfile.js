import { useState } from "react"
import { api } from "../lib/api.js"
import { useAuth } from "../context/AuthContext.jsx"

// Update/Delete over the current user themselves — rounds out User CRUD
// (Create = register, Read = AuthContext's /auth/me on load).
export function useProfile() {
  const { logout, updateUser } = useAuth()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const updateProfile = async (name, email) => {
    setSaving(true)
    setError("")
    try {
      const { user } = await api.put("/auth/me", { name, email })
      updateUser(user)
      return user
    } catch (err) {
      setError(err.message)
      throw err
    } finally {
      setSaving(false)
    }
  }

  // Kept as a thin alias — the shared Settings.jsx (farmer/admin) only ever
  // updates the name, so it shouldn't need to know about the email param.
  const updateName = (name) => updateProfile(name, undefined)

  const deleteAccount = async () => {
    await api.del("/auth/me")
    logout()
  }

  return { saving, error, updateProfile, updateName, deleteAccount }
}
