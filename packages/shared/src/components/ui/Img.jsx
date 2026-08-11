import { useEffect, useRef, useState } from "react"
import { isImageFailed, isImageLoaded, markImageFailed, markImageLoaded } from "../../lib/images.js"

// The single <img> wrapper for every API/GridFS-served image in all three apps.
//
// What a bare <img> got wrong, and what each line here is for:
//
// 1. NO FLASH ON A REVISIT. The server already answers these with a one-year
//    immutable Cache-Control, so coming back to a page costs no network — but
//    a freshly mounted <img> still starts transparent and fades in, which
//    reads as "loading again". `isImageLoaded` remembers what has decoded this
//    session, so a known image is painted opaque on its first frame with no
//    transition at all. This is the visible half of the caching work.
// 2. NO EMPTY GREY BOX. A first load shows a pulsing placeholder sized by the
//    parent, then crossfades — instead of a hard pop.
// 3. NO LAYOUT SHIFT. The wrapper fills (h-full/w-full) whatever fixed or
//    aspect-ratio box the caller already provides, and the placeholder is
//    absolutely positioned within it — so the space is reserved before any
//    byte arrives and nothing reflows when one does.
// 4. LAZY BY DEFAULT. A 60-product grid used to open 60 connections at once,
//    starving the images actually on screen. `priority` opts the few
//    above-the-fold ones (hero slide, first row) back into eager loading —
//    lazy-loading an LCP image is its own performance bug.
// 5. A REAL FALLBACK. A deleted or still-uploading GridFS id rendered the
//    browser's broken-image glyph; now it renders whatever the caller passes
//    as `fallback`, and the failure is remembered so sibling cards showing the
//    same missing id don't each retry it.
export function Img({
  src,
  alt = "",
  className = "",
  imgClassName = "",
  fallback = null,
  priority = false,
  // The wrapper element. Defaults to a div, but a div is not valid inside a
  // <p> — the browser silently closes the paragraph around it and the layout
  // comes apart. AdminBanners renders a 16px product thumbnail inline in a
  // caption paragraph, so that one call site passes as="span".
  as: Wrapper = "div",
  sizes,
  onLoad,
  ...rest
}) {
  const ref = useRef(null)

  // Seeded from the session-wide record rather than always starting at
  // "loading": starting at loading and correcting in an effect would still
  // paint one transparent frame, which is the exact flash this exists to
  // remove.
  const statusFor = (value) => {
    if (!value) return "empty"
    if (isImageFailed(value)) return "error"
    return isImageLoaded(value) ? "ready" : "loading"
  }

  const [status, setStatus] = useState(() => statusFor(src))

  // Recomputed DURING render when src changes, not in an effect. An effect
  // runs after paint, so the first frame of a new src would be drawn with the
  // previous image's status — a gallery stepping from photo 1 to photo 2 would
  // briefly show an unloaded image at full opacity, then snap back to the
  // placeholder once the effect caught up. This is React's documented
  // adjust-state-on-prop-change pattern: the extra render is discarded before
  // anything reaches the screen.
  const [renderedSrc, setRenderedSrc] = useState(src)
  if (src !== renderedSrc) {
    setRenderedSrc(src)
    setStatus(statusFor(src))
  }

  useEffect(() => {
    if (status !== "loading") return
    // An image restored from the HTTP cache can finish before React attaches
    // the onLoad handler, so the event never fires and the placeholder would
    // sit there forever over a fully-decoded image. `complete` is the only
    // reliable way to catch that race.
    const node = ref.current
    if (node?.complete && node.naturalWidth > 0) {
      markImageLoaded(src)
      setStatus("ready")
    }
  }, [src, status])

  const handleLoad = (e) => {
    const wasLoading = status === "loading"
    markImageLoaded(src)
    setStatus("ready")
    // The fade is run as a Web Animation rather than a CSS transition, for two
    // reasons. First, a transition would never have fired at all: opacity goes
    // 0 -> 1 and the transition property is removed in the SAME render, so the
    // browser has nothing to interpolate. Second, a lingering
    // `transition: opacity` on this element would hijack `transition-property`
    // from the caller's own class — ProductCard's hover zoom is
    // `transition-transform` — and there is no way to merge the two without
    // knowing the caller's duration. An animation touches neither.
    //
    // Only when the image genuinely arrived just now: one already decoded this
    // session is painted opaque on its first frame with nothing to animate,
    // which is the entire point of the session-level decode memo.
    if (wasLoading) {
      ref.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: "ease-out" })
    }
    onLoad?.(e)
  }

  const handleError = () => {
    markImageFailed(src)
    setStatus("error")
  }

  if (status === "empty" || status === "error") {
    return <Wrapper className={`grid h-full w-full place-items-center ${className}`}>{fallback}</Wrapper>
  }

  return (
    <Wrapper className={`relative block h-full w-full overflow-hidden ${className}`}>
      {status === "loading" && <span className="absolute inset-0 animate-pulse bg-[var(--overlay-5)]" aria-hidden="true" />}
      <img
        ref={ref}
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        // `async` keeps a large photo's decode off the main thread, so a long
        // grid scrolls smoothly instead of hitching as each row decodes.
        decoding="async"
        fetchpriority={priority ? "high" : undefined}
        sizes={sizes}
        onLoad={handleLoad}
        onError={handleError}
        // Opacity is set inline rather than with a Tailwind class so it can't
        // be won or lost against whatever the caller passes in imgClassName.
        // No `transition` here on purpose — the fade-in is a Web Animation
        // started in handleLoad; see the note there.
        style={{ opacity: status === "ready" ? 1 : 0 }}
        className={`h-full w-full ${imgClassName}`}
        {...rest}
      />
    </Wrapper>
  )
}
