import { useCallback, useEffect, useRef } from "react"
import { api } from "../lib/api.js"
import { invalidate } from "../lib/queryCache.js"
import { qk, STALE } from "../lib/queryKeys.js"
import { useQuery } from "./useQuery.js"

// The shared Farming Assistant knowledge base. Reads are open (nothing in here
// is sensitive and every user's assistant retrieves from the same corpus);
// writes are admin-only, enforced server-side at the route level.
//
// Ingestion is asynchronous by design: the POST returns as soon as the
// document row exists, then chunking + embedding runs in the background and
// flips `status` from "processing" to "ready". So this hook polls while
// anything is still processing, and stops as soon as nothing is in flight so
// an idle page isn't hammering the API.
const POLL_MS = 2000

export function useDocuments() {
  const { data, error, loading, refresh } = useQuery(
    qk.documentList(),
    () => api.get("/documents").then(({ documents }) => documents),
    {
      // Deliberately shorter than POLL_MS. The poll below calls `refresh`,
      // which forces past staleTime anyway — but any *other* trigger (a
      // remount, an invalidate) during an ingestion also needs to actually go
      // to the network, because the whole point of that window is watching a
      // status flip. A long stale window here would freeze the badge on
      // "Processing" until the entry aged out.
      staleTime: STALE.documents,
    }
  )

  const documents = data || []
  const processing = documents.some((d) => d.status === "processing")

  const timerRef = useRef(null)
  useEffect(() => {
    if (!processing) return
    timerRef.current = setInterval(() => refresh(), POLL_MS)
    return () => clearInterval(timerRef.current)
  }, [processing, refresh])

  const afterWrite = useCallback(() => invalidate(qk.documents), [])

  const addText = useCallback(
    async (title, text) => {
      await api.post("/documents/text", { title, text })
      afterWrite()
    },
    [afterWrite]
  )

  const addFile = useCallback(
    async (file) => {
      const formData = new FormData()
      formData.append("file", file)
      await api.postForm("/documents", formData)
      afterWrite()
    },
    [afterWrite]
  )

  const rename = useCallback(
    async (id, title) => {
      await api.put(`/documents/${id}`, { title })
      afterWrite()
    },
    [afterWrite]
  )

  const remove = useCallback(
    async (id) => {
      await api.del(`/documents/${id}`)
      afterWrite()
    },
    [afterWrite]
  )

  return { documents, loading, error, processing, refresh, addText, addFile, rename, remove }
}
