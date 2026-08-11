import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"

// Read/Update/Delete over the conversations resource. Create isn't exposed
// here — a conversation comes into existence as a side effect of sending the
// first message (see useChat), matching POST /api/chat/message server-side.
export function useConversations() {
  const [conversations, setConversations] = useState([])

  const refresh = useCallback(() => {
    return api.get("/chat/conversations").then(({ conversations }) => setConversations(conversations))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const rename = useCallback(
    async (id, title) => {
      await api.put(`/chat/conversations/${id}`, { title })
      await refresh()
    },
    [refresh]
  )

  const remove = useCallback(
    async (id) => {
      await api.del(`/chat/conversations/${id}`)
      await refresh()
    },
    [refresh]
  )

  return { conversations, refresh, rename, remove }
}
