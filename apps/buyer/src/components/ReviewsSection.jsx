import { useMemo, useState } from "react"
import { BadgeCheck, MessageSquarePlus, Star, SlidersHorizontal, X } from "lucide-react"
import { Button, Select, Textarea, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { useT } from "@shared/i18n/index.js"
import { formatNumber, formatRelativeTime } from "@shared/lib/format.js"
import { BottomSheet } from "./BottomSheet.jsx"

// Row of stars at an arbitrary size. `value` may be fractional (the product's
// denormalized ratingAvg is a mean), so a star is filled proportionally rather
// than rounded — 4.6 that renders as 5 solid stars overstates the rating.
function Stars({ value, size = 14, className = "" }) {
  return (
    <span className={`inline-flex ${className}`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i))
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0 text-[var(--overlay-16)]" />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star size={size} className="fill-[var(--color-warning)] text-[var(--color-warning)]" />
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}

function StarPicker({ value, onChange }) {
  const { t } = useT()
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} aria-label={t("product.reviews.rateStars", { count: n })}>
          <Star
            size={28}
            className={n <= value ? "fill-[var(--color-warning)] text-[var(--color-warning)]" : "text-[var(--overlay-25)]"}
          />
        </button>
      ))}
    </div>
  )
}

// Deterministic tint per reviewer so the same person keeps the same avatar
// colour down the list. Hash of the name, not a random pick — a colour that
// changes between renders reads as a glitch.
const AVATAR_TONES = [
  "bg-[var(--color-brand-500)] text-[var(--color-on-brand)]",
  "bg-[var(--color-warning-soft)] text-[var(--color-warning)]",
  "bg-[var(--color-success-soft)] text-[var(--color-success)]",
  "bg-[var(--overlay-16)] text-[var(--color-text-primary)]",
]

function avatarTone(name) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return AVATAR_TONES[hash % AVATAR_TONES.length]
}

// The full reviews block: an aggregate panel with a real rating distribution,
// star/sort controls, and the list itself.
//
// Two things here are honest by construction rather than decorative:
//
//  - "Verified purchase" is on EVERY review, because the server refuses to
//    create one without a delivered order containing the product
//    (reviews.controller.js). It isn't a badge some reviews earn; it's a
//    property of the schema, and saying so is the point.
//  - The distribution bars are counted from the reviews actually loaded, not
//    from a separate aggregate the client can't verify — so the bars and the
//    list can never disagree.
//
// Deliberately NOT built: helpful/unhelpful votes, photo reviews, "top
// review". None of them have a field behind them, and a vote button that
// silently does nothing is worse than no vote button.
export function ReviewsSection({ reviews, product, canReview, onSubmitReview, submitting, lang }) {
  const { t } = useT()
  const [starFilter, setStarFilter] = useState(0) // 0 = all
  const [sort, setSort] = useState("recent")
  const [writeOpen, setWriteOpen] = useState(false)
  const [form, setForm] = useState({ rating: 5, comment: "" })

  const total = reviews.length

  // Counts per star, index 0 => 1 star. Derived, never fetched.
  const distribution = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0]
    for (const r of reviews) {
      const i = Math.round(r.rating) - 1
      if (i >= 0 && i < 5) buckets[i] += 1
    }
    return buckets
  }, [reviews])

  // Averaged from the loaded reviews, falling back to the product's
  // denormalized ratingAvg when there are none to average.
  const average = total ? reviews.reduce((sum, r) => sum + r.rating, 0) / total : product.ratingAvg || 0

  const visible = useMemo(() => {
    const filtered = starFilter ? reviews.filter((r) => Math.round(r.rating) === starFilter) : reviews
    const sorted = [...filtered]
    if (sort === "highest") sorted.sort((a, b) => b.rating - a.rating)
    else if (sort === "lowest") sorted.sort((a, b) => a.rating - b.rating)
    else sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    return sorted
  }, [reviews, starFilter, sort])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const ok = await onSubmitReview(form)
    if (ok) {
      setForm({ rating: 5, comment: "" })
      setWriteOpen(false)
    }
  }

  return (
    <section id="reviews" className="scroll-mt-20">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
          {t("product.reviews.title", { count: total })}
        </h2>
        {canReview && (
          <Button size="sm" variant="outline" onClick={() => setWriteOpen(true)}>
            <MessageSquarePlus size={14} /> {t("product.reviews.write")}
          </Button>
        )}
      </div>

      {total === 0 ? (
        <EmptyState
          icon={Star}
          title={t("product.reviews.emptyTitle")}
          description={t("product.reviews.emptyDescription")}
          action={
            canReview ? (
              <Button size="sm" onClick={() => setWriteOpen(true)}>
                <MessageSquarePlus size={14} /> {t("product.reviews.write")}
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr] lg:gap-8">
          {/* Aggregate panel */}
          <div className="lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4">
              <div className="flex items-center gap-3">
                <p className="text-4xl font-semibold leading-none text-[var(--color-text-primary)]">
                  {formatNumber(average, lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </p>
                <div>
                  <Stars value={average} size={15} />
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    {t("product.reviews.basedOn", { count: total })}
                  </p>
                </div>
              </div>

              {/* Distribution. Each row is a filter toggle, not just a chart —
                  tapping "5 star" is the fastest way to read the good reviews,
                  and on Amazon/Flipkart that bar IS the control. */}
              <div className="mt-4 space-y-1">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = distribution[star - 1]
                  const pct = total ? (count / total) * 100 : 0
                  const active = starFilter === star
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setStarFilter(active ? 0 : star)}
                      disabled={count === 0}
                      aria-pressed={active}
                      className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors disabled:cursor-default disabled:opacity-45 ${
                        active ? "bg-[var(--overlay-8)]" : "hover:bg-[var(--overlay-5)]"
                      }`}
                    >
                      {/* Wide enough for "5 stars" (and its Hindi/Tamil
                          equivalents) on one line, and nowrap so it can never
                          break into two — a wrapped label doubles the height of
                          every row in the histogram. */}
                      <span className="w-14 shrink-0 whitespace-nowrap text-[11px] tabular-nums text-[var(--color-text-secondary)]">
                        {t("product.reviews.starCount", { count: star })}
                      </span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--overlay-8)]">
                        <span
                          className="block h-full rounded-full bg-[var(--color-warning)] transition-[width] duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </span>
                      <span className="w-6 shrink-0 text-right text-[11px] tabular-nums text-[var(--color-text-muted)]">
                        {formatNumber(count, lang)}
                      </span>
                    </button>
                  )
                })}
              </div>

              <p className="mt-3 flex items-center gap-1.5 border-t border-[var(--overlay-8)] pt-3 text-[11px] leading-snug text-[var(--color-text-muted)]">
                <BadgeCheck size={13} className="shrink-0 text-[var(--color-success)]" />
                {t("product.reviews.allVerifiedNote")}
              </p>
            </div>
          </div>

          {/* List */}
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {starFilter > 0 && (
                <button
                  type="button"
                  onClick={() => setStarFilter(0)}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--overlay-8)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                >
                  {t("product.reviews.filteredBy", { count: starFilter })}
                  <X size={12} />
                </button>
              )}
              <div className="ml-auto flex items-center gap-1.5">
                <SlidersHorizontal size={13} className="text-[var(--color-text-muted)]" />
                <Select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label={t("product.reviews.sortLabel")}
                  className="h-9 w-auto pr-8 text-xs"
                >
                  <option value="recent">{t("product.reviews.sortRecent")}</option>
                  <option value="highest">{t("product.reviews.sortHighest")}</option>
                  <option value="lowest">{t("product.reviews.sortLowest")}</option>
                </Select>
              </div>
            </div>

            {visible.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--color-border)] px-4 py-8 text-center text-sm text-[var(--color-text-muted)]">
                {t("product.reviews.noneAtRating", { count: starFilter })}
              </p>
            ) : (
              <ul className="space-y-3">
                {visible.map((r) => {
                  const name = r.buyer?.name || t("product.reviews.anonymousBuyer")
                  return (
                    <li key={r._id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4">
                      <div className="flex items-start gap-3">
                        <span
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${avatarTone(name)}`}
                          aria-hidden="true"
                        >
                          {name.trim().charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <p className="text-sm font-medium text-[var(--color-text-primary)]">{name}</p>
                            {/* True for every review by schema — see the note
                                at the top of this file. */}
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--color-success)]">
                              <BadgeCheck size={12} /> {t("product.reviews.verifiedPurchase")}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-2">
                            <Stars value={r.rating} size={12} />
                            {r.createdAt && (
                              <span className="text-[11px] text-[var(--color-text-muted)]">
                                {formatRelativeTime(r.createdAt, lang)}
                              </span>
                            )}
                          </div>
                          {r.comment && (
                            <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">{r.comment}</p>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Writing a review goes in the same slide-up sheet as the offer flow,
          rather than an inline card that pushes the list down the page. */}
      <BottomSheet open={writeOpen} onClose={() => setWriteOpen(false)} title={t("product.reviews.sheetTitle")}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="mb-1.5 text-sm font-medium text-[var(--color-text-primary)]">{t("product.reviews.ratingQuestion")}</p>
            <StarPicker value={form.rating} onChange={(rating) => setForm((f) => ({ ...f, rating }))} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--color-text-primary)]">
              {t("product.reviews.commentLabel")}
            </label>
            <Textarea
              value={form.comment}
              onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))}
              placeholder={t("product.reviews.commentPlaceholder")}
              rows={4}
            />
          </div>
          <Button type="submit" loading={submitting} className="w-full">
            {t("product.reviews.submit")}
          </Button>
        </form>
      </BottomSheet>
    </section>
  )
}

export { Stars }
