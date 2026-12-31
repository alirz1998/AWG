'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { formatNotificationTime } from '@/lib/notifications'
import { CHAT_MESSAGE_MAX, type ChatConversationSummary } from '@/lib/customer-chat'
import { btnPrimary, btnSecondary } from '@/lib/ui'

type Message = {
  id: string
  senderName: string
  body: string
  createdAt: string
  mine: boolean
}

export default function ChatThread({ conversationId }: { conversationId: string }) {
  const router = useRouter()
  const [conversation, setConversation] = useState<ChatConversationSummary | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    async function refresh() {
      const response = await fetch(`/api/chat/${conversationId}`, { cache: 'no-store' })
      const body = (await response.json().catch(() => null)) as {
        conversation?: ChatConversationSummary
        messages?: Message[]
        error?: unknown
      } | null
      if (cancelled) return
      if (!response.ok) {
        setError(typeof body?.error === 'string' ? body.error : 'Die Unterhaltung konnte nicht geladen werden.')
        return
      }
      setError(null)
      if (body?.conversation) setConversation(body.conversation)
      setMessages(Array.isArray(body?.messages) ? body.messages.filter(isMessage) : [])
    }
    void refresh()
    const timer = window.setInterval(() => {
      void refresh()
    }, 8_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [conversationId])

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
  }, [messages.length])

  async function send(event: React.FormEvent) {
    event.preventDefault()
    const body = text.trim()
    if (!body || busy) return
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(`/api/chat/${conversationId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      })
      const payload = (await response.json().catch(() => null)) as { message?: Message; error?: unknown } | null
      if (!response.ok || !payload?.message) {
        setError(typeof payload?.error === 'string' ? payload.error : 'Die Nachricht konnte nicht gesendet werden.')
        return
      }
      setText('')
      setMessages((current) => [...current, payload.message as Message])
    } finally {
      setBusy(false)
    }
  }

  async function removeConversation() {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(`/api/chat/${conversationId}`, { method: 'DELETE' })
      const payload = (await response.json().catch(() => null)) as { error?: unknown } | null
      if (!response.ok) {
        setError(typeof payload?.error === 'string' ? payload.error : 'Das Gespräch konnte nicht gelöscht werden.')
        return
      }
      router.push('/chat')
    } finally {
      setBusy(false)
    }
  }

  const note = conversation?.kind === 'note'

  return (
    <div className="flex min-h-[calc(100dvh-9rem)] flex-col">
      <div className="border-b border-[var(--hairline)] px-4 py-3">
        <Link href="/chat" className="text-sm text-white/60 underline">
          ← Chat
        </Link>
        <h1 className="mt-2 text-lg font-medium text-white">{conversation?.counterpartName ?? 'Unterhaltung'}</h1>
        <p className="text-xs text-[var(--muted)]">
          {conversation?.kind === 'customer' && conversation.companyName
            ? conversation.companyName
            : conversation?.kind === 'internal'
              ? 'Intern'
              : conversation?.kind === 'note'
                ? 'Nur für mich'
                : ''}
        </p>
        {conversation ? (
          <div className="mt-3">
            {confirmDelete ? (
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-3">
                <p className="text-sm text-white">
                  {note
                    ? 'Diese Notiz wird endgültig gelöscht.'
                    : 'Das Gespräch verschwindet nur aus deiner Liste. Die andere Person behält den Verlauf.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={btnPrimary} onClick={() => void removeConversation()} disabled={busy}>
                    {note ? 'Endgültig löschen' : 'Aus meiner Liste nehmen'}
                  </button>
                  <button type="button" className={btnSecondary} onClick={() => setConfirmDelete(false)} disabled={busy}>
                    Abbrechen
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="text-xs text-[var(--muted)] underline underline-offset-4 hover:text-white"
                onClick={() => setConfirmDelete(true)}
              >
                Gespräch löschen
              </button>
            )}
          </div>
        ) : null}
      </div>

      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Noch keine Nachrichten. Schreib die erste.</p>
        ) : (
          messages.map((message) => (
            <div key={message.id} className={`flex ${message.mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3 py-2 ${
                  message.mine ? 'bg-[var(--cta)] text-[var(--cta-text)]' : 'bg-[var(--card-alt)] text-white'
                }`}
              >
                <p className={`text-[11px] ${message.mine ? 'text-[var(--cta-text)]/70' : 'text-[var(--muted)]'}`}>
                  {message.senderName} · {formatNotificationTime(message.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{message.body}</p>
              </div>
            </div>
          ))
        )}
      </div>

      <form onSubmit={(event) => void send(event)} className="border-t border-[var(--hairline)] px-4 py-3">
        {error ? <p className="mb-2 text-xs text-white/75">{error}</p> : null}
        <label className="sr-only" htmlFor="chat-body">
          Nachricht
        </label>
        <textarea
          id="chat-body"
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, CHAT_MESSAGE_MAX))}
          rows={2}
          maxLength={CHAT_MESSAGE_MAX}
          placeholder="Nachricht schreiben"
          className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--field)] px-4 py-3 text-sm text-white placeholder:text-white/40"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-[11px] text-white/40">
            {text.length}/{CHAT_MESSAGE_MAX}
          </span>
          <button type="submit" className={btnPrimary} disabled={busy || !text.trim()}>
            Senden
          </button>
        </div>
      </form>
    </div>
  )
}

function isMessage(value: unknown): value is Message {
  if (!value || typeof value !== 'object') return false
  const row = value as Message
  return typeof row.id === 'string' && typeof row.body === 'string' && typeof row.senderName === 'string'
}
