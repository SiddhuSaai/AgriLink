import { useEffect, useRef, useState } from "react"
import { ImagePlus, X, Star, AlertCircle } from "lucide-react"
import { Img } from "../ui/Img.jsx"
import { productImageUrl } from "../../lib/images.js"
import { MAX_IMAGES } from "../../lib/constants.js"
import { useT } from "@shared/i18n/index.js"

// Combined manager for photos that are already saved (GridFS ids) and photos
// picked in this editing session but not yet uploaded. Both are shown in one
// grid because from the seller's point of view they're the same thing — "the
// photos on my listing" — and a separate "existing" vs "new" split makes
// reordering and removal confusing.
//
// The first image is the cover: it's what the storefront grid tile and the
// cart line use, so it's labelled explicitly rather than left as an
// undocumented side effect of upload order.
export function ImageManager({ existing = [], pendingFiles, onPendingChange, onRemoveExisting, error }) {
  const { t } = useT()
  const inputRef = useRef(null)
  const [previews, setPreviews] = useState([])
  const [localError, setLocalError] = useState("")

  // Object URLs must be revoked or the blobs leak for the lifetime of the tab.
  useEffect(() => {
    const urls = pendingFiles.map((file) => URL.createObjectURL(file))
    setPreviews(urls)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [pendingFiles])

  const total = existing.length + pendingFiles.length

  const handlePick = (e) => {
    const picked = Array.from(e.target.files || [])
    // Reset immediately so re-picking the same file still fires a change event.
    e.target.value = ""
    if (!picked.length) return

    setLocalError("")
    const room = MAX_IMAGES - total
    if (room <= 0) {
      setLocalError(t("sellerForm.images.limitReached", { max: MAX_IMAGES }))
      return
    }
    if (picked.length > room) {
      // Plural via the engine's _one/_other suffixes rather than a hand-rolled
      // `room === 1 ? "" : "s"` — Hindi and Tamil don't pluralise by appending.
      setLocalError(t("sellerForm.images.roomLeft", { count: room }))
    }
    onPendingChange([...pendingFiles, ...picked.slice(0, room)])
  }

  const removePending = (index) => {
    setLocalError("")
    onPendingChange(pendingFiles.filter((_, i) => i !== index))
  }

  const message = error || localError

  return (
    <section className="space-y-2.5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
            <ImagePlus size={14} className="text-[var(--color-brand-400)]" />
            {t("sellerForm.images.title")}
          </h3>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            {t("sellerForm.images.hint", { max: MAX_IMAGES })}
          </p>
        </div>
        {/* `used`, not `count` — a numeric `count` var makes the engine look for
            _one/_other plural forms, which this bare ratio doesn't have. */}
        <span className="text-xs font-medium text-[var(--color-text-muted)]">
          {t("sellerForm.images.count", { used: total, max: MAX_IMAGES })}
        </span>
      </header>

      {message && (
        <p className="flex items-start gap-1.5 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-xs text-[var(--color-danger)]">
          <AlertCircle size={13} className="mt-px shrink-0" />
          {message}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
        {existing.map((id, i) => (
          <figure key={String(id)} className="group relative aspect-square overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--overlay-5)]">
            {/* Already-saved photos. The pending-upload previews below stay a
                raw <img>: those are object URLs that get revoked on unmount,
                so recording them as "loaded for the session" would be a lie
                about a URL that no longer resolves. */}
            <Img src={productImageUrl(String(id))} alt="" imgClassName="object-cover" priority />
            {i === 0 && (
              <figcaption className="absolute bottom-0 left-0 right-0 flex items-center justify-center gap-1 bg-black/60 py-0.5 text-[9px] font-semibold text-white">
                <Star size={9} className="fill-white" /> {t("sellerForm.images.cover")}
              </figcaption>
            )}
            <button
              type="button"
              onClick={() => onRemoveExisting(id)}
              aria-label={t("sellerForm.images.remove")}
              className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
            >
              <X size={13} />
            </button>
          </figure>
        ))}

        {pendingFiles.map((file, i) => (
          <figure
            key={`${file.name}-${i}`}
            className="group relative aspect-square overflow-hidden rounded-xl border border-dashed border-[var(--color-brand-500)] bg-[var(--overlay-5)]"
          >
            {previews[i] && <img src={previews[i]} alt="" className="h-full w-full object-cover" />}
            <figcaption className="absolute bottom-0 left-0 right-0 bg-[var(--color-brand-500)] py-0.5 text-center text-[9px] font-semibold text-[var(--color-on-brand)]">
              {existing.length === 0 && i === 0 ? t("sellerForm.images.coverNew") : t("sellerForm.images.new")}
            </figcaption>
            <button
              type="button"
              onClick={() => removePending(i)}
              aria-label={t("sellerForm.images.remove")}
              className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
            >
              <X size={13} />
            </button>
          </figure>
        ))}

        {total < MAX_IMAGES && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="grid aspect-square place-items-center rounded-xl border border-dashed border-[var(--color-border)] text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-brand-500)] hover:text-[var(--color-brand-400)]"
          >
            <span className="flex flex-col items-center gap-1">
              <ImagePlus size={18} />
              <span className="text-[10px] font-medium">{t("common.add")}</span>
            </span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        multiple
        className="hidden"
        onChange={handlePick}
      />
    </section>
  )
}
