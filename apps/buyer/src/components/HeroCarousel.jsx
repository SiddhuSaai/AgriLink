import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ChevronLeft, ChevronRight, Sparkles, HandCoins, ShieldCheck, ArrowRight } from "lucide-react"
import { buttonClass } from "@shared/components/ui/Primitives.jsx"
import { useBanners, bannerImageUrl } from "@shared/hooks/useBanners.js"
import { Img } from "@shared/components/ui/Img.jsx"
import { useT } from "@shared/i18n/index.js"

// Own brand-palette visuals, not stock/fake product photography. Shown only
// as a fallback before an admin has configured any real banners — see below.
//
// The copy lives as translation KEYS, not strings: a module-level array can't
// call a hook, so each slide carries the key and the render resolves it.
const FALLBACK_SLIDES = [
  {
    key: "direct",
    icon: Sparkles,
    eyebrowKey: "store.hero.slide1.eyebrow",
    titleKey: "store.hero.slide1.title",
    bodyKey: "store.hero.slide1.body",
    ctaKey: "store.hero.slide1.cta",
    to: "/",
    gradient: "linear-gradient(135deg, var(--color-brand-600), var(--color-brand-400))",
  },
  {
    key: "fair-price",
    icon: HandCoins,
    eyebrowKey: "store.hero.slide2.eyebrow",
    titleKey: "store.hero.slide2.title",
    bodyKey: "store.hero.slide2.body",
    ctaKey: "store.hero.slide2.cta",
    to: "/",
    gradient: "linear-gradient(135deg, var(--color-brand-700), var(--color-brand-500))",
  },
  {
    key: "passport",
    icon: ShieldCheck,
    eyebrowKey: "store.hero.slide3.eyebrow",
    titleKey: "store.hero.slide3.title",
    bodyKey: "store.hero.slide3.body",
    ctaKey: "store.hero.slide3.cta",
    to: "/",
    gradient: "linear-gradient(135deg, var(--color-brand-500), var(--color-brand-300))",
  },
]

const INTERVAL_MS = 5500

// Admin-managed marketing slides (see apps/admin/src/pages/AdminBanners.jsx)
// once at least one exists — image only, no title/body/badge/CTA rendered on
// top, and every slide sits in the exact same fixed-aspect box regardless of
// the source image's own dimensions, cropped (never stretched) to fill it.
// Falls back to the static brand-palette slides above on a fresh platform
// that hasn't had any banners configured yet, so the home page never shows a
// blank hole while that's true.
export function HeroCarousel() {
  const { banners, loading } = useBanners()
  const { t } = useT()
  const [index, setIndex] = useState(0)

  const usingBanners = banners.length > 0
  const count = usingBanners ? banners.length : FALLBACK_SLIDES.length

  useEffect(() => {
    setIndex(0)
  }, [usingBanners])

  useEffect(() => {
    if (count < 2) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), INTERVAL_MS)
    return () => clearInterval(timer)
  }, [count])

  const goTo = (i) => setIndex((i + count) % count)

  if (loading) {
    return <div className="aspect-[16/9] w-full animate-pulse rounded-2xl bg-[var(--overlay-5)]" />
  }

  if (usingBanners) {
    const banner = banners[index]
    // priority: the hero is the storefront's LCP element on every visit, and
    // lazy-loading an LCP image is a performance bug rather than a saving.
    // Only the current slide is mounted, so the rest are warmed ahead of time
    // by useBanners (see prefetchImages there) — without that, each 5.5s
    // advance on the first pass would land on an empty box.
    const image = <Img src={bannerImageUrl(banner)} alt="" imgClassName="object-cover" priority />
    return (
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[var(--overlay-5)]">
        {banner.product ? <Link to={`/products/${banner.product}`}>{image}</Link> : image}

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              className="absolute left-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/25 text-white hover:bg-black/40 sm:grid"
              aria-label={t("store.hero.prevSlide")}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              className="absolute right-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/25 text-white hover:bg-black/40 sm:grid"
              aria-label={t("store.hero.nextSlide")}
            >
              <ChevronRight size={18} />
            </button>
            <div className="absolute bottom-3 left-0 right-0 flex items-center justify-center gap-1.5">
              {banners.map((b, i) => (
                <button
                  key={b._id}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={t("store.hero.goToSlide", { number: i + 1 })}
                  className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/50"}`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    )
  }

  const slide = FALLBACK_SLIDES[index]

  return (
    <div className="relative overflow-hidden rounded-2xl" style={{ background: slide.gradient }}>
      <div className="relative min-h-[220px] px-6 py-8 sm:min-h-[240px] sm:px-10 sm:py-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-3 py-1 text-xs font-medium text-white/90">
          <slide.icon size={12} />
          {t(slide.eyebrowKey)}
        </span>
        <h2 className="mt-3 max-w-md text-2xl font-semibold leading-tight text-white sm:text-3xl">{t(slide.titleKey)}</h2>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/85">{t(slide.bodyKey)}</p>
        <Link to={slide.to} className={`${buttonClass("primary", "sm")} mt-5 !bg-white !text-[var(--color-brand-700)] hover:!bg-white/90`}>
          {t(slide.ctaKey)} <ArrowRight size={14} />
        </Link>
      </div>

      <button
        type="button"
        onClick={() => goTo(index - 1)}
        className="absolute left-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/15 text-white hover:bg-black/25 sm:grid"
        aria-label={t("store.hero.prevSlide")}
      >
        <ChevronLeft size={18} />
      </button>
      <button
        type="button"
        onClick={() => goTo(index + 1)}
        className="absolute right-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/15 text-white hover:bg-black/25 sm:grid"
        aria-label={t("store.hero.nextSlide")}
      >
        <ChevronRight size={18} />
      </button>

      <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center gap-1.5">
        {FALLBACK_SLIDES.map((s, i) => (
          <button
            key={s.key}
            type="button"
            onClick={() => goTo(i)}
            aria-label={t("store.hero.goToSlide", { number: i + 1 })}
            className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/40"}`}
          />
        ))}
      </div>
    </div>
  )
}
