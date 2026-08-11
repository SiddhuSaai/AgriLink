import { useEffect, useRef } from "react"
import { connectLiveFeed } from "../lib/sse.js"

// Subscribes once for the lifetime of the calling component and always
// invokes the LATEST onEvent — the ref indirection means callers don't need
// to useCallback their handler to avoid tearing the SSE connection down and
// reconnecting on every render.
export function useLiveFeed(onEvent) {
  const handlerRef = useRef(onEvent)
  handlerRef.current = onEvent

  useEffect(() => {
    const disconnect = connectLiveFeed((event) => handlerRef.current?.(event))
    return disconnect
  }, [])
}
