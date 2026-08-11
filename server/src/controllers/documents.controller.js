import { Document } from "../models/Document.js"
import { Chunk } from "../models/Chunk.js"
import { uploadBuffer, openDownloadStream, deleteFile } from "../lib/gridfs.js"
import { extractText } from "../lib/extractText.js"
import { ingestDocument } from "../lib/rag.js"

export async function createFromUpload(req, res) {
  if (!req.file) return res.status(400).json({ error: req.t("errors.document.fileRequired") })

  const { buffer, originalname, mimetype, size } = req.file
  const gridFsId = await uploadBuffer(buffer, originalname, mimetype)

  const document = await Document.create({
    owner: req.userId,
    title: originalname,
    source: "upload",
    mimeType: mimetype,
    sizeBytes: size,
    gridFsId,
    status: "processing",
  })

  res.status(201).json({ document })

  // Fire-and-forget: the response already went out. Every branch of this
  // chain must resolve, never reject — an unhandled rejection here crashes
  // the whole process, not just this request. updateOne (not document.save())
  // because the document may already be gone by the time this runs (deleted,
  // or its owner's whole account deleted) — a zero-match update is a no-op,
  // where .save() would throw DocumentNotFoundError.
  extractText(buffer, mimetype)
    .then((text) => ingestDocument(document, text))
    .catch((err) => Document.updateOne({ _id: document._id }, { status: "error", error: err.message }))
    .catch(() => {})
}

export async function createFromText(req, res) {
  const { title, text } = req.body
  if (!title || !text) return res.status(400).json({ error: req.t("errors.document.titleTextRequired") })

  const document = await Document.create({
    owner: req.userId,
    title,
    source: "paste",
    mimeType: "text/plain",
    sizeBytes: Buffer.byteLength(text, "utf-8"),
    status: "processing",
  })

  res.status(201).json({ document })
  // ingestDocument never rejects (see its own comment) — .catch is a no-cost
  // safety net against an unhandled rejection here ever crashing the process.
  ingestDocument(document, text).catch(() => {})
}

// Not owner-scoped: this is the shared knowledge base (see routes file) —
// the real authorization boundary for writes is requireRole("admin") at the
// route level, not "did this admin personally create it."
export async function list(req, res) {
  const documents = await Document.find({}).sort({ createdAt: -1 })
  res.json({ documents })
}

export async function update(req, res) {
  const { title } = req.body
  if (!title || !title.trim()) return res.status(400).json({ error: req.t("errors.document.titleRequired") })

  const document = await Document.findByIdAndUpdate(req.params.id, { title: title.trim() }, { new: true })
  if (!document) return res.status(404).json({ error: req.t("errors.document.notFound") })
  res.json({ document })
}

export async function getFile(req, res) {
  const document = await Document.findById(req.params.id)
  if (!document || !document.gridFsId) return res.status(404).json({ error: req.t("errors.document.fileNotFound") })

  res.setHeader("Content-Type", document.mimeType || "application/octet-stream")
  const stream = openDownloadStream(document.gridFsId)
  stream.on("error", () => res.status(404).end())
  stream.pipe(res)
}

export async function remove(req, res) {
  const document = await Document.findById(req.params.id)
  if (!document) return res.status(404).json({ error: req.t("errors.document.notFound") })

  if (document.gridFsId) await deleteFile(document.gridFsId).catch(() => {})
  await Chunk.deleteMany({ document: document._id })
  await document.deleteOne()

  res.status(204).end()
}
