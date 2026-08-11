import { Link } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { ProductCard } from "@shared/components/marketplace/ProductCard.jsx"
import { useT } from "@shared/i18n/index.js"

// A curated teaser, not "show everything" — always exactly 2 rows, at a
// column count that scales with screen width: 2×2 on mobile, 3×2 on tablet,
// 4×2 on desktop. A fixed row count keeps every section on the home page the
// same predictable height regardless of how many products a category
// actually has; "See all" — a link in the header and a full-width button
// under the grid — is the real, unbounded browse entry point.
const MAX_PREVIEW = 8 // the largest grid this ever needs to fill: 2 rows × 4 cols on desktop

// Fixed grid, not a horizontal-scroll carousel: a scroll row hides how many
// items exist behind a swipe gesture, where a grid shows the whole preview
// at a glance — the density real grocery apps (Blinkit, Zepto) use for
// category teasers on their home screens. Extra items beyond what the
// current breakpoint's 2-row grid holds are rendered but hidden rather than
// sliced out in JS, so growing the viewport reveals more of the SAME
// products already fetched instead of triggering a re-render with different
// ones.
//
// The grid deliberately bleeds a little past the page's own side padding
// (-mx-4, then a smaller px-2.5 reapplied) so cards sit closer to the true
// screen edge than the page's prose/headings — a tighter, more edge-to-edge
// density than a padded content page, while the section heading above it
// stays aligned with the rest of the page's text.
//
// `title` arrives already display-ready — either a translated UI string or an
// admin-authored category name off the category document — so it is never run
// through t() here, only interpolated into the footer's own sentence.
export function ProductRail({ title, products, seeAllHref }) {
  const { t } = useT()

  if (!products.length) return null

  const shown = products.slice(0, MAX_PREVIEW)

  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-base font-semibold text-[var(--color-text-primary)] sm:text-lg">{title}</h2>
        {seeAllHref && (
          <Link to={seeAllHref} className="flex items-center gap-0.5 text-xs font-medium text-[var(--color-brand-text)] hover:underline">
            {t("common.viewAll")} <ChevronRight size={14} />
          </Link>
        )}
      </div>
      <div className="-mx-4 grid grid-cols-2 gap-2 px-2.5 sm:mx-0 sm:grid-cols-3 sm:gap-3 sm:px-0 lg:grid-cols-4">
        {shown.map((p, i) => (
          <div
            key={p._id}
            className={
              i < 4
                ? undefined // 1st–4th: the mobile 2×2, visible everywhere
                : i < 6
                  ? "hidden sm:block" // 5th–6th: only once tablet's 3 cols give a full 2nd row
                  : "hidden lg:block" // 7th–8th: only once desktop's 4 cols give a full 2nd row
            }
          >
            <ProductCard product={p} />
          </div>
        ))}
      </div>
      {/* Full-width footer CTA, in addition to the small header link — the
          header one is what you use while scrolling past, this one catches you
          once you've actually read the grid and want more of the same thing.
          It mirrors the grid's own bleed (-mx-4 + px-2.5) exactly rather than
          the page's padding, so it lines up flush with the outer edge of the
          card columns above it instead of jutting out past them.
          Rendered whenever there's a destination at all, NOT gated on "is
          there more than the grid shows" — the header link isn't either, and a
          footer that appears under some sections and not others reads as a
          glitch. Recently viewed passes no seeAllHref, so it gets neither. */}
      {seeAllHref && (
        <div className="-mx-4 mt-2.5 px-2.5 sm:mx-0 sm:mt-3 sm:px-0">
          <Link
            to={seeAllHref}
            className="flex h-11 w-full items-center justify-center gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-card)] text-sm font-semibold text-[var(--color-brand-text)] transition-colors hover:border-[var(--color-border-hover)] hover:bg-[var(--color-bg-card-hover)]"
          >
            {t("store.rail.viewAllOf", { title })}
            <ChevronRight size={16} />
          </Link>
        </div>
      )}
    </section>
  )
}
