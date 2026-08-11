import { useRef, useState } from "react"
import { motion } from "framer-motion"
import { BookOpen, Upload, Trash2, Loader2, FileText, Plus, AlertCircle, CheckCircle2 } from "lucide-react"
import { AppShell } from "@shared/components/layout/AppShell.jsx"
import { Button, Input, Textarea, Badge, EmptyState } from "@shared/components/ui/Primitives.jsx"
import { useDocuments } from "@shared/hooks/useDocuments.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useT, useEnumLabel } from "@shared/i18n/index.js"
import { formatDate } from "@shared/lib/format.js"
import { stagger, fadeUp } from "@shared/lib/animations.js"

// Admin-facing management for the Farming Assistant's shared knowledge base.
//
// This is the only write surface for that corpus anywhere in the product —
// farmers and buyers deliberately get no "upload your own document" UI, because
// every user's assistant retrieves from this same corpus and it's only
// trustworthy if one curator controls it (the API enforces that with
// requireRole("admin") on writes; this page is just the interface to it).
//
// Adding an article is a real pipeline, not a form that stores a string: the
// text is chunked, each chunk is embedded locally with a 384-dim model, and the
// vectors land in the `chunks` collection behind an Atlas Vector Search index.
// That happens in the background after the POST returns, which is why rows show
// a live "Processing" state until they flip to "Ready".

// Tone and icon only — the label itself is a schema enum (Document.status), so
// it goes through useEnumLabel rather than being spelled out here.
const STATUS = {
  processing: { tone: "warning", icon: Loader2, spin: true },
  ready: { tone: "success", icon: CheckCircle2 },
  error: { tone: "danger", icon: AlertCircle },
}

function StatusBadge({ document }) {
  const { t } = useT()
  const enumLabel = useEnumLabel()
  const meta = STATUS[document.status] || STATUS.processing
  const Icon = meta.icon
  return (
    <span className="inline-flex items-center gap-1.5">
      <Badge tone={meta.tone}>
        <Icon size={11} className={meta.spin ? "mr-1 animate-spin" : "mr-1"} />
        {enumLabel("docStatus", document.status)}
      </Badge>
      {document.status === "ready" && (
        <span className="text-xs text-[var(--color-text-muted)]">
          {t("admin.knowledge.chunksEmbedded", { count: document.chunkCount })}
        </span>
      )}
    </span>
  )
}

export function AdminKnowledge() {
  const { documents, loading, error, addText, addFile, remove } = useDocuments()
  const { toast, confirm } = useToast()
  const { t, lang } = useT()

  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [text, setText] = useState("")
  const [submitting, setSubmitting] = useState(false)
  // Inline validation only — it belongs next to the form it's about. Anything
  // that comes back from the server goes through a toast instead.
  const [formError, setFormError] = useState("")
  const fileRef = useRef(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError("")
    if (!title.trim() || !text.trim()) {
      setFormError(t("admin.knowledge.errors.required"))
      return
    }
    setSubmitting(true)
    const articleTitle = title.trim()
    try {
      await addText(articleTitle, text.trim())
      setTitle("")
      setText("")
      setOpen(false)
      // Deliberately not "Ready": the POST only creates the row — chunking and
      // embedding run in the background, and the row's own badge is what turns
      // green when they finish.
      toast.success(t("admin.knowledge.toast.added", { title: articleTitle }), t("admin.knowledge.toast.indexing"))
    } catch (err) {
      toast.error(t("admin.knowledge.toast.addFailed"), err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    // Reset immediately so picking the same file twice in a row still fires a
    // change event — otherwise a failed upload can't simply be retried.
    e.target.value = ""
    if (!file) return
    setSubmitting(true)
    try {
      await addFile(file)
      toast.success(t("admin.knowledge.toast.uploaded", { name: file.name }), t("admin.knowledge.toast.indexing"))
    } catch (err) {
      toast.error(t("admin.knowledge.toast.uploadFailed", { name: file.name }), err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (doc) => {
    const ok = await confirm({
      title: t("admin.knowledge.confirmRemove.title", { title: doc.title }),
      description: t("admin.knowledge.confirmRemove.body"),
      confirmLabel: t("common.remove"),
      tone: "danger",
    })
    if (!ok) return
    try {
      await remove(doc._id)
      toast.success(t("admin.knowledge.toast.removed", { title: doc.title }))
    } catch (err) {
      toast.error(t("admin.knowledge.toast.removeFailed"), err.message)
    }
  }

  const ready = documents.filter((d) => d.status === "ready").length
  const totalChunks = documents.reduce((n, d) => n + (d.chunkCount || 0), 0)

  return (
    <AppShell title={t("admin.knowledge.title")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--color-text-secondary)]">{t("admin.knowledge.subtitle")}</p>
          {/* Said out loud rather than left implicit: unlike product and
              category prose, nothing in this corpus is machine-translated —
              the assistant retrieves and cites these articles verbatim. */}
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t("admin.knowledge.englishOnly")}</p>
          {documents.length > 0 && (
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {t("admin.knowledge.indexed", { count: documents.length, ready })} ·{" "}
              {t("admin.knowledge.vectors", { count: totalChunks })}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept=".txt,.md,.pdf,text/plain,application/pdf" className="hidden" onChange={handleFile} />
          <Button variant="outline" onClick={() => fileRef.current?.click()} loading={submitting && !open}>
            <Upload size={15} /> {t("admin.knowledge.uploadFile")}
          </Button>
          <Button onClick={() => setOpen((o) => !o)}>
            <Plus size={15} /> {t("admin.knowledge.writeArticle")}
          </Button>
        </div>
      </div>

      {formError && (
        <p className="mt-3 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{formError}</p>
      )}
      {error && <p className="mt-3 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

      {open && (
        <motion.form
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSubmit}
          className="card mt-4 space-y-3 p-4"
        >
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("admin.knowledge.form.titlePlaceholder")}
            autoFocus
          />
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder={t("admin.knowledge.form.textPlaceholder")}
          />
          <div className="flex gap-2">
            <Button type="submit" loading={submitting}>
              {t("admin.knowledge.form.submit")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </motion.form>
      )}

      <div className="mt-5">
        {loading ? (
          <div className="grid place-items-center py-16">
            <Loader2 className="animate-spin text-[var(--color-text-muted)]" />
          </div>
        ) : documents.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={t("admin.knowledge.empty.title")}
            description={t("admin.knowledge.empty.body")}
            action={
              <Button onClick={() => setOpen(true)}>
                <Plus size={15} /> {t("admin.knowledge.empty.action")}
              </Button>
            }
          />
        ) : (
          <motion.div initial="hidden" animate="visible" variants={stagger(0.04)} className="space-y-2.5">
            {documents.map((doc) => (
              <motion.div key={doc._id} variants={fadeUp} className="card flex items-start gap-3 p-4">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--overlay-5)] text-[var(--color-text-muted)]">
                  <FileText size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-[var(--color-text-primary)]">{doc.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <StatusBadge document={doc} />
                    <span className="text-xs text-[var(--color-text-muted)]">
                      {doc.source === "upload" ? t("admin.knowledge.source.upload") : t("admin.knowledge.source.written")} ·{" "}
                      {formatDate(doc.createdAt, lang)}
                    </span>
                  </div>
                  {doc.status === "error" && doc.error && (
                    <p className="mt-1.5 text-xs text-[var(--color-danger)]">{doc.error}</p>
                  )}
                </div>
                <Button variant="ghost" size="sm" onClick={() => handleDelete(doc)} className="text-[var(--color-danger)]">
                  <Trash2 size={14} />
                </Button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </AppShell>
  )
}
