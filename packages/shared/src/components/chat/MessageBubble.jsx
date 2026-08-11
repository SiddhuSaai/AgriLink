import ReactMarkdown from "react-markdown"
import { FileText } from "lucide-react"
import { useT } from "@shared/i18n/index.js"

// `content` and every source's title/snippet stay exactly as they arrive:
// the answer is composed server-side out of the admin-curated (English)
// knowledge base, so running it through the UI translator would be a lie
// about what was actually retrieved. Only the chrome is translated — the
// composer carries a note saying so.
export function MessageBubble({ role, content, sources = [], streaming = false }) {
  const { t } = useT()
  const isUser = role === "user"

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
          isUser ? "bg-[var(--color-brand-500)] text-[var(--color-on-brand)]" : "card"
        }`}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap">{content}</p>
        ) : (
          <div className="md">
            <ReactMarkdown>{content || (streaming ? t("assistant.thinking") : "")}</ReactMarkdown>
            {streaming && <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse-dot rounded-sm bg-[var(--color-brand-400)] align-middle" />}
          </div>
        )}

        {sources.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--overlay-8)] pt-2.5">
            {sources.map((s, i) => (
              <span
                key={i}
                className="inline-flex max-w-[12rem] items-center gap-1 truncate rounded-full bg-[var(--overlay-8)] px-2 py-1 text-[11px] text-[var(--color-text-muted)]"
                title={s.text}
              >
                <FileText size={11} className="shrink-0" />
                [{i + 1}] {s.documentTitle}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
