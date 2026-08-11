import { useLayoutEffect, useRef, useState } from "react"
import * as Icons from "lucide-react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useCategories, categoryImageUrl } from "@shared/hooks/useCategories.js"
import { Img } from "@shared/components/ui/Img.jsx"
import { useT, useContentTranslation } from "@shared/i18n/index.js"

// Categories are admin-managed data now, not a hardcoded list — the tile shows
// the uploaded image when there is one, and falls back to the lucide icon named
// on the category document otherwise. Looking the component up by name from the
// icon set keeps the server free of any UI dependency: it stores the string
// "Carrot", the client decides what that looks like.
function CategoryIcon({ name, size = 22 }) {
  const Icon = Icons[name] || Icons.Leaf
  return <Icon size={size} />
}

const SCROLL_STEP = 320

const arrowButtonClass =
  "z-20 grid h-8 w-8 shrink-0 self-start mt-3 sm:mt-4 place-items-center text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"

// Categories shown as tappable tiles right on the home page, not buried in
// the hamburger — burying primary browse entry points behind a menu tap is
// a common ecommerce navigation mistake (Wayfair/Target both surface
// category tiles above the fold instead).
//
// Always a single scrolling row, never wrapping into multiple lines even at
// desktop widths — arrow buttons only make sense against something that
// actually scrolls. The native scrollbar is hidden (.no-scrollbar) in favor
// of two deliberate "this scrolls" signals real ecommerce rails use: an edge
// fade that hints more content sits just off-screen, and chevron buttons
// that appear only when there's something to scroll to.
//
// The arrows are flex SIBLINGS of the scroll area, not an absolutely
// positioned overlay on top of it — overlaying looked right only at the two
// scroll extremes; at every position in between, a tile is genuinely
// scrolling underneath wherever the button sits, so no amount of padding on
// the scroll content can keep it clear. Giving the arrows their own
// permanent, non-scrolling column is the only way a tile is never covered.
//
// Each arrow mounts only for the direction that currently has somewhere to
// go (canScrollLeft/canScrollRight individually), not a combined "is this
// row scrollable at all" flag — a merely-invisible-but-still-mounted button
// still reserves its flex column, which reads as a phantom blank gap at
// whichever end has nothing to scroll to yet.
export function CategoryRail({ activeCategory, onSelect }) {
  const { categories, loading } = useCategories()
  const { t } = useT()
  // The tile's own label is admin-authored content, translated off the
  // category document rather than from a key — the taxonomy is data.
  const { tc } = useContentTranslation()
  const scrollRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = () => {
    const el = scrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 4)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }

  useLayoutEffect(() => {
    updateScrollState()
    const el = scrollRef.current
    if (!el) return
    el.addEventListener("scroll", updateScrollState, { passive: true })
    window.addEventListener("resize", updateScrollState)
    return () => {
      el.removeEventListener("scroll", updateScrollState)
      window.removeEventListener("resize", updateScrollState)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories.length])

  const scrollBy = (direction) => {
    scrollRef.current?.scrollBy({ left: direction * SCROLL_STEP, behavior: "smooth" })
  }

  if (loading) {
    return (
      <div className="-mx-4 flex gap-3 overflow-hidden px-4 pb-1 sm:mx-0 sm:px-0">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex shrink-0 flex-col items-center gap-1.5">
            <div className="h-14 w-14 animate-pulse rounded-2xl bg-[var(--overlay-8)] sm:h-16 sm:w-16" />
            <div className="h-3 w-12 animate-pulse rounded bg-[var(--overlay-8)]" />
          </div>
        ))}
      </div>
    )
  }

  // A brand-new platform genuinely has no categories until an admin adds them.
  // Rendering nothing is better than an empty bordered strip.
  if (!categories.length) return null

  return (
    <div className="-mx-4 flex items-start gap-1.5 sm:mx-0">
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          aria-label={t("store.categories.scrollLeft")}
          className={arrowButtonClass}
        >
          <ChevronLeft size={16} />
        </button>
      )}

      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-3 bg-gradient-to-r from-[var(--color-bg-primary)] to-transparent transition-opacity duration-200 ${
            canScrollLeft ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 z-10 w-3 bg-gradient-to-l from-[var(--color-bg-primary)] to-transparent transition-opacity duration-200 ${
            canScrollRight ? "opacity-100" : "opacity-0"
          }`}
        />

        <div ref={scrollRef} className="no-scrollbar flex gap-3 overflow-x-auto scroll-smooth px-4 pb-1 sm:px-0">
          {categories.map((category) => {
            const active = activeCategory === category.slug
            const imageUrl = categoryImageUrl(category)
            return (
              <button
                key={category._id}
                type="button"
                onClick={() => onSelect(active ? null : category.slug)}
                className="flex shrink-0 flex-col items-center gap-1.5"
              >
                <span
                  className={`grid h-14 w-14 place-items-center overflow-hidden rounded-2xl border transition-colors sm:h-16 sm:w-16 ${
                    active
                      ? "border-transparent bg-[var(--color-brand-500)] text-[var(--color-on-brand)]"
                      : "border-[var(--color-border)] bg-[var(--overlay-3)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-hover)]"
                  }`}
                >
                  {/* priority: the rail is the first thing under the hero on
                      the storefront home, so every tile is above the fold.
                      The lucide icon is both the no-image case and the
                      broken-image case — an admin who deletes a category
                      image gets the icon back, not a broken glyph. */}
                  <Img
                    src={imageUrl}
                    alt=""
                    imgClassName="object-cover"
                    priority
                    fallback={<CategoryIcon name={category.icon} />}
                  />
                </span>
                <span
                  className={`max-w-[4.5rem] truncate text-xs font-medium ${
                    active ? "text-[var(--color-text-primary)]" : "text-[var(--color-text-secondary)]"
                  }`}
                >
                  {tc(category, "name")}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollBy(1)}
          aria-label={t("store.categories.scrollRight")}
          className={arrowButtonClass}
        >
          <ChevronRight size={16} />
        </button>
      )}
    </div>
  )
}
