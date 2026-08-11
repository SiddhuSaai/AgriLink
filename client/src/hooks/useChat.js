import { useCallback, useEffect, useState } from "react"
import { api } from "../lib/api.js"
import { streamPost } from "../lib/sse.js"

// Owns the active conversation's message thread and the streaming send flow.
// Conversation list CRUD lives in useConversations — this hook calls
// onConversationChanged after a send completes so the caller can refresh
// that list (new conversation created, title/ordering updated).
export function useChat({ onConversationChanged } = {}) {
  const [activeId, setActiveId] = useState(null)
  const [messages, setMessages] = useState([])
  const [streaming, setStreaming] = useState(null)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!activeId) {
      setMessages([])
      return
    }
    api.get(`/chat/conversations/${activeId}/messages`).then(({ messages }) => setMessages(messages))
  }, [activeId])

  const selectConversation = useCallback((id) => setActiveId(id), [])

  const startNewConversation = useCallback(() => {
    setActiveId(null)
    setMessages([])
  }, [])

  const sendMessage = useCallback(
    async (content, mode) => {
      setError("")
      setMessages((m) => [...m, { _id: `temp-${m.length}`, role: "user", content, sources: [] }])
      setStreaming({ content: "" })

      try {
        await streamPost(
          "/chat/message",
          { content, conversationId: activeId, mode },
          {
            onEvent: (event, data) => {
              if (event === "meta") {
                if (!activeId) setActiveId(data.conversationId)
              } else if (event === "token") {
                setStreaming((s) => ({ content: (s?.content || "") + data.token }))
              } else if (event === "done") {
                setMessages((m) => [...m, data.message])
                setStreaming(null)
                onConversationChanged?.()
              } else if (event === "error") {
                setError(data.error)
                setStreaming(null)
              }
            },
          }
        )
      } catch (err) {
        setError(err.message)
        setStreaming(null)
      }
    },
    [activeId, onConversationChanged]
  )

  return { activeId, messages, streaming, error, selectConversation, startNewConversation, sendMessage }
}
