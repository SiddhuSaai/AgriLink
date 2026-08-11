import { Conversation } from "../models/Conversation.js"
import { Message } from "../models/Message.js"
import { Document } from "../models/Document.js"
import { retrieve } from "../lib/rag.js"
import { streamAnswer } from "../lib/llm.js"
import { logEvent } from "../models/Event.js"

export async function listConversations(req, res) {
  const conversations = await Conversation.find({ owner: req.userId }).sort({ updatedAt: -1 })
  res.json({ conversations })
}

export async function getMessages(req, res) {
  const conversation = await Conversation.findOne({ _id: req.params.id, owner: req.userId })
  if (!conversation) return res.status(404).json({ error: req.t("errors.chat.conversationNotFound") })

  const messages = await Message.find({ conversation: conversation._id }).sort({ createdAt: 1 })
  res.json({ conversation, messages })
}

export async function updateConversation(req, res) {
  const { title } = req.body
  if (!title || !title.trim()) return res.status(400).json({ error: req.t("errors.chat.titleRequired") })

  const conversation = await Conversation.findOneAndUpdate(
    { _id: req.params.id, owner: req.userId },
    { title: title.trim() },
    { new: true }
  )
  if (!conversation) return res.status(404).json({ error: req.t("errors.chat.conversationNotFound") })
  res.json({ conversation })
}

export async function deleteConversation(req, res) {
  const conversation = await Conversation.findOne({ _id: req.params.id, owner: req.userId })
  if (!conversation) return res.status(404).json({ error: req.t("errors.chat.conversationNotFound") })

  await Message.deleteMany({ conversation: conversation._id })
  await conversation.deleteOne()
  res.status(204).end()
}

// SSE: `event: meta` (conversationId, fires immediately) -> many `event: token`
// (answer streaming in) -> `event: done` (final persisted message + sources).
export async function sendMessage(req, res) {
  const { content, conversationId, mode = "hybrid" } = req.body
  if (!content) return res.status(400).json({ error: req.t("errors.chat.contentRequired") })

  let conversation
  if (conversationId) {
    conversation = await Conversation.findOne({ _id: conversationId, owner: req.userId })
    if (!conversation) return res.status(404).json({ error: req.t("errors.chat.conversationNotFound") })
  } else {
    conversation = await Conversation.create({ owner: req.userId, title: content.slice(0, 60) })
  }

  await Message.create({ conversation: conversation._id, owner: req.userId, role: "user", content })

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  })
  res.write(`event: meta\ndata: ${JSON.stringify({ conversationId: conversation._id })}\n\n`)

  // No ownerId: the farming knowledge base is shared across every user, not
  // scoped per-uploader — see CLAUDE.md "AI features". Each user's own
  // Conversation/Message history stays private (scoped above); only the
  // retrieval corpus is global.
  const context = await retrieve(content, { mode, limit: 5 })
  const documents = context.length
    ? await Document.find({ _id: { $in: context.map((c) => c.document) } }).select("title")
    : []
  const titleById = new Map(documents.map((d) => [String(d._id), d.title]))

  let full = ""
  try {
    for await (const token of streamAnswer(content, context)) {
      full += token
      res.write(`event: token\ndata: ${JSON.stringify({ token })}\n\n`)
    }
  } catch (err) {
    // err.message here is an internal generation failure, not copy anyone can
    // act on — the client gets a message in its own language instead.
    console.error("[chat] generation failed", err)
    res.write(`event: error\ndata: ${JSON.stringify({ error: req.t("errors.chat.streamFailed") })}\n\n`)
  }

  const sources = context.map((c) => ({
    document: c.document,
    documentTitle: titleById.get(String(c.document)) || req.t("common.untitled"),
    chunk: c._id,
    text: c.text,
    score: c.score ?? c.fusedScore,
  }))

  const assistantMessage = await Message.create({
    conversation: conversation._id,
    owner: req.userId,
    role: "assistant",
    content: full,
    sources,
  })

  conversation.set("updatedAt", new Date())
  await conversation.save()
  await logEvent("chat", req.userId, { conversationId: conversation._id, mode })

  res.write(`event: done\ndata: ${JSON.stringify({ message: assistantMessage })}\n\n`)
  res.end()
}
