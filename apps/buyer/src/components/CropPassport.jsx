import { BadgeCheck, Leaf, ShieldCheck } from "lucide-react"
import { Img } from "@shared/components/ui/Img.jsx"
import { productImageUrl } from "@shared/lib/images.js"
import { useContentTranslation, useEnumLabel, useT } from "@shared/i18n/index.js"
import { formatDate } from "@shared/lib/format.js"

// The Crop Passport rendered as an actual passport data page, not a card with
// divider lines.
//
// The name was always the pitch — "every listing carries a passport" — but the
// old UI undercut it: a plain two-column list of label/value rows separated by
// hairlines, indistinguishable from any other settings panel. A shopper had to
// read the heading to know what they were looking at. This version is the
// thing it claims to be, and every element of the document maps to a real
// field on the Product document rather than being decoration:
//
//   header band      -> issuing authority + document type
//   document number  -> the product's own ObjectId (genuinely unique, real)
//   photo panel      -> the listing's cover photo, in a passport photo well
//   data grid        -> the Crop Passport fields, OCR-B-ish mono values
//   stamp            -> certification if there is one, else the freshness call
//   MRZ strip        -> a real TD3-shaped machine-readable zone built from the
//                       same fields, so it changes per listing
//
// Nothing here invents data. If a field is missing the row is omitted, exactly
// as before — a passport with blanks is still a passport.

// Passport labels are bilingual in real documents, and every value that comes
// from a closed vocabulary (irrigation, pesticide, state) is translated
// through enumLabel. The MRZ is the deliberate exception — see buildMrz.
function Field({ label, value, wide = false, mono = true }) {
  if (!value) return null
  return (
    <div className={wide ? "col-span-2" : ""}>
      <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-[var(--color-text-muted)]">{label}</p>
      <p
        className={`mt-0.5 text-[13px] leading-snug text-[var(--color-text-primary)] ${
          mono ? "font-mono uppercase tracking-tight" : "font-medium"
        }`}
      >
        {value}
      </p>
    </div>
  )
}

// A real TD3 machine-readable zone is 2 lines × 44 characters of A–Z, 0–9 and
// `<` as the filler. Built from the RAW stored fields, never the translated
// ones: an MRZ is Latin-only by specification (that's the point of it — a
// scanner reads it regardless of the document's own script), so a Tamil UI
// still gets a scannable-looking strip instead of mojibake or a blank. This is
// also why it reads off product.state rather than enumLabel("state", …).
const MRZ_LEN = 44

function mrzChunk(value, length) {
  const cleaned = String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "<")
  return cleaned.slice(0, length).padEnd(length, "<")
}

function yymmdd(value) {
  if (!value) return "<<<<<<"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "<<<<<<"
  return (
    String(date.getFullYear()).slice(2) +
    String(date.getMonth() + 1).padStart(2, "0") +
    String(date.getDate()).padStart(2, "0")
  )
}

export function documentNumber(product) {
  return String(product?._id || "").slice(-9).toUpperCase()
}

function buildMrz(product) {
  // Line 1: document type, issuing authority, then the produce and who grew it
  // — the passport analogue of "type / country / name".
  const line1 = `PC<IND${mrzChunk(product.title, 16)}<<${mrzChunk(product.farmName || product.owner?.name, 18)}`

  // Line 2 mirrors a real second line, which is almost entirely codes and
  // dates: number, nationality, date of issue, date of expiry, then origin.
  //
  // The mapping onto this domain is exact rather than decorative — harvest
  // date IS the date of issue, and harvest + shelfLifeDays IS the date of
  // expiry. Both are real stored fields, so a listing with no shelf life
  // simply gets a filled `<<<<<<` expiry, exactly like an unset field on a
  // real machine-readable zone. An earlier version padded out truncated words
  // here ("PESTIC") which carried no information at all.
  const expiry =
    product.harvestDate && product.shelfLifeDays
      ? yymmdd(new Date(new Date(product.harvestDate).getTime() + product.shelfLifeDays * 86400000))
      : "<<<<<<"

  const line2 =
    `${mrzChunk(documentNumber(product), 9)}<IND<` +
    `${yymmdd(product.harvestDate)}<${expiry}<` +
    `${mrzChunk(product.state, 4)}<${mrzChunk(product.district, 10)}`

  return [line1.slice(0, MRZ_LEN).padEnd(MRZ_LEN, "<"), line2.slice(0, MRZ_LEN).padEnd(MRZ_LEN, "<")]
}

export function CropPassport({ product, freshness }) {
  const { t, lang } = useT()
  const { tc } = useContentTranslation()
  const enumLabel = useEnumLabel()

  const origin = [product.village, product.district].filter(Boolean).join(", ")
  const certified = product.certification && product.certification !== "None"
  const [mrz1, mrz2] = buildMrz(product)

  // The stamp is whichever claim is strongest and TRUE for this listing:
  // a certification if the farmer holds one, otherwise the pesticide status,
  // otherwise the freshness call. Never all three — a passport has one stamp
  // per entry, and stacking them would read as decoration rather than record.
  const stamp = certified
    ? { label: enumLabel("certification", product.certification), sub: t("product.passport.stampCertified") }
    : product.pesticideStatus
      ? { label: enumLabel("pesticide", product.pesticideStatus), sub: t("product.passport.stampVerified") }
      : freshness
        ? { label: freshness.label, sub: t("product.passport.stampFreshness") }
        : null

  return (
    // Capped and centred rather than full-bleed. A passport is a fixed-size
    // booklet, and stretched to a 1200px content column the data grid pulls
    // its label/value pairs so far apart that they stop reading as a document
    // and start reading as a dashboard — which is exactly what this replaced.
    <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] shadow-sm">
      {/* Issuing band. The repeating-gradient is a guilloché stand-in — the
          fine engine-turned pattern security printing uses — at low opacity so
          it reads as paper texture, never as stripes competing with the text. */}
      <div className="relative overflow-hidden bg-[var(--color-brand-600)] px-4 py-3 text-[var(--color-on-brand)] sm:px-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(115deg, transparent 0 3px, rgba(255,255,255,.9) 3px 4px), repeating-linear-gradient(65deg, transparent 0 3px, rgba(255,255,255,.55) 3px 4px)",
          }}
        />
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/40 bg-white/10">
              <Leaf size={16} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold uppercase tracking-[0.18em]">{t("product.passport.documentTitle")}</p>
              <p className="truncate text-[10px] uppercase tracking-[0.16em] opacity-80">{t("product.passport.issuedBy")}</p>
            </div>
          </div>
          <div className="hidden shrink-0 text-right sm:block">
            <p className="text-[9px] uppercase tracking-[0.16em] opacity-80">{t("product.passport.documentNo")}</p>
            {/* The listing's real ObjectId tail — unique per listing, and it
                changes visibly between products, which is what sells that this
                is a record and not a graphic. Uppercased so it matches the
                same number in the MRZ below rather than reading as two
                different identifiers. */}
            <p className="font-mono text-[12px] tracking-tight">{documentNumber(product)}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 p-4 sm:grid-cols-[auto_1fr] sm:gap-5 sm:p-5">
        {/* Photo well — the passport portrait. Fixed 3:4 like a real ID photo,
            not the square the gallery uses. */}
        <div className="flex gap-4 sm:block">
          <div className="h-[104px] w-[78px] shrink-0 overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--overlay-5)] sm:h-[132px] sm:w-[99px]">
            <Img
              src={productImageUrl(product)}
              alt=""
              imgClassName="object-cover"
              fallback={<Leaf size={22} className="text-[var(--color-text-muted)]" />}
            />
          </div>

          {stamp && (
            <div className="flex items-center sm:mt-3 sm:block">
              {/* Rotated, translucent, double-ruled — an inked stamp, not a
                  badge. aria-hidden is wrong here: it carries the pesticide /
                  certification claim, which is real information, so it stays
                  in the accessibility tree. */}
              <div className="inline-flex -rotate-[7deg] flex-col items-center rounded-md border-[2.5px] border-[var(--color-success)]/55 px-2 py-1 text-center text-[var(--color-success)]">
                <span className="text-[10px] font-bold uppercase leading-tight tracking-[0.08em]">{stamp.label}</span>
                <span className="text-[7.5px] uppercase tracking-[0.14em] opacity-75">{stamp.sub}</span>
              </div>
            </div>
          )}
        </div>

        {/* Data page. Two columns of label/value like a passport's biodata
            page — no divider rules at all; the uppercase micro-labels and the
            monospace values do the separating, which is exactly how the real
            document does it. */}
        <div className="min-w-0">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Field label={t("product.passport.produce")} value={tc(product, "title")} wide />
            <Field label={t("product.passport.farm")} value={product.farmName} />
            <Field label={t("product.passport.origin")} value={origin} />
            <Field label={t("product.passport.state")} value={enumLabel("state", product.state)} />
            <Field label={t("product.passport.harvestDate")} value={formatDate(product.harvestDate, lang)} />
            <Field label={t("product.passport.irrigation")} value={enumLabel("irrigation", product.irrigationMethod)} />
            <Field label={t("product.passport.fertilizer")} value={enumLabel("fertilizer", product.fertilizerUsed)} />
            <Field label={t("product.passport.pesticide")} value={enumLabel("pesticide", product.pesticideStatus)} />
            <Field
              label={t("product.passport.shelfLife")}
              value={product.shelfLifeDays ? t("product.passport.shelfLifeDays", { count: product.shelfLifeDays }) : null}
            />
          </div>

          {/* Storage advice is free prose the farmer typed, so it breaks the
              mono grid and reads as a note — the "observations" page. */}
          {tc(product, "storageAdvice") && (
            <div className="mt-3.5 rounded-lg bg-[var(--overlay-3)] px-3 py-2">
              <Field label={t("product.passport.storageAdvice")} value={tc(product, "storageAdvice")} mono={false} wide />
            </div>
          )}
        </div>
      </div>

      {/* Machine-readable zone. Scrolls horizontally on a narrow phone rather
          than wrapping — a wrapped MRZ is not an MRZ, and the fixed 44-column
          block is the whole visual signature of the thing. */}
      <div className="border-t border-dashed border-[var(--color-border)] bg-[var(--overlay-3)] px-4 py-2.5 sm:px-5">
        <div className="no-scrollbar overflow-x-auto">
          <pre className="w-max font-mono text-[10px] leading-[1.5] tracking-[0.08em] text-[var(--color-text-secondary)] sm:text-[11.5px]">
            {mrz1}
            {"\n"}
            {mrz2}
          </pre>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--color-border)] px-4 py-2.5 text-[10px] text-[var(--color-text-muted)] sm:px-5">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck size={11} /> {t("product.passport.footerSelfDeclared")}
        </span>
        {product.owner?.verified && (
          <span className="inline-flex items-center gap-1 text-[var(--color-success)]">
            <BadgeCheck size={11} /> {t("product.passport.footerVerifiedFarmer")}
          </span>
        )}
      </div>
    </div>
  )
}
