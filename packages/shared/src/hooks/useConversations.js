import { useCallback } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// Read/Update/Delete over the conversations resource. Create isn't exposed
// here — a conversation comes into existence as a side effect of sending the
// first message (see useChat), matching POST /api/chat/message server-side.
//
// Only the conversation *list* is cached. The messages inside one, and the
// streaming reply itself, are not — see useChat.js.
export function useConversations() {
  const { data, error, refresh } = useQuery(
    qk.conversationList(),
    () => api.get("/chat/conversations").then(({ conversations }) => conversations),
    { staleTime: STALE.conversations }
  )

  const rename = useCallback(async (id, title) => {
    await api.put(`/chat/conversations/${id}`, { title })
    invalidate(qk.conversations)
  }, [])

  const remove = useCallback(async (id) => {
    await api.del(`/chat/conversations/${id}`)
    invalidate(qk.conversations)
  }, [])

  return { conversations: data || [], error, refresh, rename, remove }
}
