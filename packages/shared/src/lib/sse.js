import { API_URL, getToken, getApiLanguage } from "./api.js"

// Chat streaming needs a POST body, which native EventSource can't send —
// so we parse the same `event: x\ndata: y\n\n` wire format by hand over a
// fetch() ReadableStream instead.
export async function streamPost(path, body, { onEvent, signal } = {}) {
  const token = getToken()
  const res = await fetch(`${API_URL}/api${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      // This is a hand-rolled fetch rather than a call through api.js, so it
      // has to stamp the language itself — without this the assistant's own
      // "nothing found in the knowledge base" message comes back in English
      // while everything around it is translated.
      "Accept-Language": getApiLanguage(),
    },
    body: JSON.stringify(body),
    signal,
  })

  if (!res.ok || !res.body) {
    let message = `Request failed: ${res.status}`
    try {
      const data = await res.json()
      message = data.error || message
    } catch {}
    throw new Error(message)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    let boundary
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const rawEvent = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      if (!rawEvent.trim() || rawEvent.startsWith(":")) continue

      let eventName = "message"
      let data = ""
      for (const line of rawEvent.split("\n")) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim()
        else if (line.startsWith("data:")) data += line.slice(5).trim()
      }
      if (!data) continue
      try {
        onEvent?.(eventName, JSON.parse(data))
      } catch {
        onEvent?.(eventName, data)
      }
    }
  }
}

// GET-based SSE (change-stream-backed live feed) — native EventSource works
// fine here since there's no request body, just a ?token= query param.
export function connectLiveFeed(onEvent) {
  const token = getToken()
  if (!token) return () => {}

  // `lang` as a query param, not a header: native EventSource cannot set
  // request headers at all, which is exactly why middleware/locale.js accepts
  // ?lang= as an alternative to Accept-Language.
  const source = new EventSource(
    `${API_URL}/api/live/feed?token=${encodeURIComponent(token)}&lang=${encodeURIComponent(getApiLanguage())}`
  )
  source.onmessage = (e) => {
    try {
      onEvent(JSON.parse(e.data))
    } catch {}
  }
  return () => source.close()
}
