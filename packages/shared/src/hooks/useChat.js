import { useCallback, useEffect, useRef, useState } from "react"
import { api } from "../lib/api.js"
import { streamPost } from "../lib/sse.js"
import { invalidate, setQueryData } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// Owns the active conversation's message thread and the streaming send flow.
//
// The thread is cached per conversation id, so clicking between conversations
// in the sidebar re-renders instantly instead of re-fetching a thread the user
// read ten seconds ago. The message list in the cache is also the live one the
// send flow writes into — there is no second copy in local state to drift out
// of sync with it.
//
// The STREAM itself is never cached, and must not be: `streaming` is
// deliberately plain component state that exists only while tokens are
// arriving, and it is thrown away the moment the finished message is committed.
export function useChat({ onConversationChanged } = {}) {
  const [activeId, setActiveId] = useState(null)
  const [streaming, setStreaming] = useState(null)
  const [sendError, setSendError] = useState("")

  // A conversation that doesn't exist server-side yet has no id and therefore
  // no cache key, but the user's first message still has to appear the instant
  // they hit send. This holds it for the ~200ms until the `meta` event comes
  // back with the real id, at which point it's handed over to the cache.
  const [draft, setDraft] = useState([])

  const { data, error: loadError, refresh } = useQuery(
    qk.conversationMessages(activeId),
    () => api.get(`/chat/conversations/${activeId}/messages`).then(({ messages }) => messages),
    { enabled: !!activeId, staleTime: STALE.conversations }
  )

  const messages = activeId ? data || [] : draft

  // The send flow needs the id and the thread as they are *now*, not as they
  // were when the callback was created — a conversation can be created
  // mid-send, which changes both.
  const activeIdRef = useRef(activeId)
  activeIdRef.current = activeId
  const messagesRef = useRef(messages)
  messagesRef.current = messages

  useEffect(() => {
    setSendError("")
  }, [activeId])

  const selectConversation = useCallback((id) => {
    setActiveId(id)
    setDraft([])
  }, [])

  const startNewConversation = useCallback(() => {
    setActiveId(null)
    setDraft([])
  }, [])

  const appendMessage = useCallback((message) => {
    const id = activeIdRef.current
    if (id) setQueryData(qk.conversationMessages(id), (prev) => [...(prev || []), message])
    else setDraft((d) => [...d, message])
  }, [])

  const sendMessage = useCallback(
    async (content, mode) => {
      setSendError("")
      const optimistic = { _id: `temp-${messagesRef.current.length}`, role: "user", content, sources: [] }
      appendMessage(optimistic)
      setStreaming({ content: "" })

      try {
        await streamPost(
          "/chat/message",
          { content, conversationId: activeIdRef.current, mode },
          {
            onEvent: (event, data) => {
              if (event === "meta") {
                if (!activeIdRef.current) {
                  // Seed the new conversation's cache entry with what's
                  // already on screen BEFORE switching to it. Setting activeId
                  // first would give useQuery a key it considers empty and
                  // send it off to fetch a thread that is still mid-write on
                  // the server — the response would come back without the
                  // assistant's reply and visibly clobber it.
                  const id = data.conversationId
                  setQueryData(qk.conversationMessages(id), [...messagesRef.current])
                  activeIdRef.current = id
                  setActiveId(id)
                  setDraft([])
                }
              } else if (event === "token") {
                setStreaming((s) => ({ content: (s?.content || "") + data.token }))
              } else if (event === "done") {
                appendMessage(data.message)
                setStreaming(null)
                // A send creates or re-titles a conversation and moves it to
                // the top of the list.
                invalidate(qk.conversationList())
                onConversationChanged?.()
              } else if (event === "error") {
                setSendError(data.error)
                setStreaming(null)
                // The optimistic user message may or may not have been
                // persisted before the failure. Re-read rather than guess —
                // leaving a message on screen that isn't in the database is
                // how a user ends up sending it twice.
                invalidate(qk.conversationMessages(activeIdRef.current))
              }
            },
          }
        )
      } catch (err) {
        setSendError(err.message)
        setStreaming(null)
        invalidate(qk.conversationMessages(activeIdRef.current))
      }
    },
    [appendMessage, onConversationChanged]
  )

  return {
    activeId,
    messages,
    streaming,
    error: sendError || loadError,
    refresh,
    selectConversation,
    startNewConversation,
    sendMessage,
  }
}
