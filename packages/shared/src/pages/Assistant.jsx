import { useEffect, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { PanelLeft, X, Sprout } from "lucide-react"
import { AppShell } from "../components/layout/AppShell.jsx"
import { ConversationList } from "../components/chat/ConversationList.jsx"
import { MessageBubble } from "../components/chat/MessageBubble.jsx"
import { Composer } from "../components/chat/Composer.jsx"
import { EmptyState } from "../components/ui/Primitives.jsx"
import { useConversations } from "../hooks/useConversations.js"
import { useChat } from "../hooks/useChat.js"
import { useToast } from "@shared/context/ToastContext.jsx"
import { useT } from "@shared/i18n/index.js"

// The Farming Assistant — architecturally the same RAG chat pipeline as the
// original chassis, repointed at the shared farming knowledge base (see
// CLAUDE.md "AI features"). No mode picker here (always hybrid, the best
// default) — that technical comparison lives in the Search Playground.
export function Assistant() {
  const { t } = useT()
  const { toast, confirm } = useToast()
  const { conversations, refresh: refreshConversations, rename, remove } = useConversations()
  const { activeId, messages, streaming, error, selectConversation, startNewConversation, sendMessage } = useChat({
    onConversationChanged: refreshConversations,
  })
  const [mobileListOpen, setMobileListOpen] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, streaming])

  // A send can fail *after* the request resolved — the SSE stream emits its own
  // `error` event mid-answer — so the failure lands in hook state instead of
  // rejecting where we could catch it. Mirroring that state into a toast is the
  // only way to report it without useChat knowing about the toast channel.
  // `error` itself is server-authored prose and already arrives translated —
  // every API call carries Accept-Language (see I18nContext) — so only the
  // headline above it is a t() key.
  useEffect(() => {
    if (error) toast.error(t("assistant.toast.answerFailed"), error)
  }, [error, toast, t])

  const handleSelect = (id) => {
    selectConversation(id)
    setMobileListOpen(false)
  }

  const handleNew = () => {
    startNewConversation()
    setMobileListOpen(false)
  }

  const handleRemove = async (id) => {
    const ok = await confirm({
      title: t("assistant.deleteConfirm.title"),
      description: t("assistant.deleteConfirm.description"),
      confirmLabel: t("common.delete"),
      tone: "danger",
    })
    if (!ok) return
    try {
      await remove(id)
      if (id === activeId) startNewConversation()
      toast.success(t("assistant.toast.deleted"))
    } catch (err) {
      toast.error(t("assistant.toast.deleteFailed"), err.message)
    }
  }

  return (
    <AppShell title={t("assistant.title")}>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr] lg:items-start">
        <div className="card hidden lg:block lg:h-[calc(100dvh-6rem)] lg:overflow-hidden">
          <ConversationList
            conversations={conversations}
            activeId={activeId}
            onSelect={handleSelect}
            onNew={handleNew}
            onRename={rename}
            onRemove={handleRemove}
          />
        </div>

        <div className="flex flex-col gap-3">
          <div className="card flex items-center justify-between p-3 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileListOpen(true)}
              className="flex items-center gap-2 text-sm font-medium text-[var(--color-text-secondary)]"
            >
              <PanelLeft size={16} /> {t("assistant.conversations")}
            </button>
            <button type="button" onClick={handleNew} className="text-sm font-medium text-[var(--color-brand-400)]">
              {t("assistant.newChat")}
            </button>
          </div>

          <div className="card flex min-h-[55vh] flex-col p-4">
            <div className="flex-1 space-y-4">
              {messages.length === 0 && !streaming ? (
                <EmptyState icon={Sprout} title={t("assistant.empty.title")} description={t("assistant.empty.description")} />
              ) : (
                messages.map((m) => <MessageBubble key={m._id} role={m.role} content={m.content} sources={m.sources} />)
              )}
              {streaming && <MessageBubble role="assistant" content={streaming.content} streaming />}
              <div ref={bottomRef} />
            </div>
          </div>

          <div className="sticky bottom-20 z-10 md:bottom-4">
            <Composer
              onSend={(content) => sendMessage(content, "hybrid")}
              disabled={!!streaming}
              placeholder={t("assistant.composer.placeholder")}
            />
            {/* Said out loud rather than left for the user to discover: the
                knowledge base is admin-curated in English and the answer is
                composed server-side from it, so translating the chrome around
                it doesn't translate the answer. Same honesty rule the Fair
                Price Negotiator follows when it has no comparables.
                It carries its own background because it sits inside the
                sticky container — a bare <p> here would have page content
                scrolling visibly behind the text. */}
            <p className="mt-1.5 rounded-xl bg-[var(--color-bg-secondary)] px-3 py-1 text-center text-[11px] leading-snug text-[var(--color-text-muted)]">
              {t("assistant.knowledgeBaseLanguageNote")}
            </p>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {mobileListOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/60 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileListOpen(false)}
            />
            <motion.div
              className="fixed inset-y-0 left-0 z-40 w-72 border-r border-[var(--color-border)] bg-[var(--color-bg-secondary)] lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex justify-end p-2">
                <button
                  type="button"
                  onClick={() => setMobileListOpen(false)}
                  className="grid h-9 w-9 place-items-center rounded-full bg-[var(--overlay-8)] text-[var(--color-text-primary)]"
                  aria-label={t("common.close")}
                >
                  <X size={16} />
                </button>
              </div>
              <ConversationList
                conversations={conversations}
                activeId={activeId}
                onSelect={handleSelect}
                onNew={handleNew}
                onRename={rename}
                onRemove={handleRemove}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </AppShell>
  )
}
