import { useState } from "react"
import { Plus, MessageSquare, Pencil, Trash2, Check, X } from "lucide-react"

export function ConversationList({ conversations, activeId, onSelect, onNew, onRename, onRemove }) {
  const [editingId, setEditingId] = useState(null)
  const [editValue, setEditValue] = useState("")

  const startEdit = (c) => {
    setEditingId(c._id)
    setEditValue(c.title)
  }

  const confirmEdit = async (id) => {
    const title = editValue.trim()
    setEditingId(null)
    if (!title) return
    await onRename(id, title)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between p-3">
        <span className="text-sm font-semibold text-[var(--color-text-primary)]">Conversations</span>
        <button
          type="button"
          onClick={onNew}
          className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--overlay-8)] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
          aria-label="New conversation"
        >
          <Plus size={16} />
        </button>
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-2">
        {conversations.length === 0 && <p className="px-2 py-6 text-center text-xs text-[var(--color-text-muted)]">No conversations yet</p>}
        {conversations.map((c) => {
          const isActive = activeId === c._id
          const isEditing = editingId === c._id

          if (isEditing) {
            return (
              <div key={c._id} className="flex items-center gap-1 px-1 py-0.5">
                <input
                  autoFocus
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") confirmEdit(c._id)
                    if (e.key === "Escape") setEditingId(null)
                  }}
                  className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--color-brand-500)] bg-[var(--overlay-3)] px-2 text-sm text-[var(--color-text-primary)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => confirmEdit(c._id)}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--color-brand-500)] text-[var(--color-on-brand)]"
                  aria-label="Save"
                >
                  <Check size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--overlay-8)] text-[var(--color-text-secondary)]"
                  aria-label="Cancel"
                >
                  <X size={13} />
                </button>
              </div>
            )
          }

          return (
            <div
              key={c._id}
              className={`flex items-center gap-1 rounded-lg pr-1 transition-colors ${
                isActive ? "bg-[var(--color-brand-500)] text-[var(--color-on-brand)]" : "text-[var(--color-text-secondary)] hover:bg-[var(--overlay-5)]"
              }`}
            >
              <button onClick={() => onSelect(c._id)} className="flex min-w-0 flex-1 items-center gap-2 py-2.5 pl-3 text-left text-sm">
                <MessageSquare size={14} className="shrink-0" />
                <span className="truncate">{c.title}</span>
              </button>
              <button
                type="button"
                onClick={() => startEdit(c)}
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-md opacity-60 transition-opacity hover:opacity-100 ${
                  isActive ? "hover:bg-black/10" : "hover:bg-[var(--overlay-8)]"
                }`}
                aria-label="Rename"
              >
                <Pencil size={12} />
              </button>
              <button
                type="button"
                onClick={() => onRemove(c._id)}
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-md opacity-60 transition-opacity hover:opacity-100 ${
                  isActive ? "hover:bg-black/10" : "hover:bg-[var(--overlay-8)] hover:text-[var(--color-danger)]"
                }`}
                aria-label="Delete"
              >
                <Trash2 size={12} />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
