'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatNotificationTime } from '@/lib/notifications'
import type { ChatConversationSummary } from '@/lib/customer-chat'
import { btnPrimary } from '@/lib/ui'

type InboxPayload = {
  schemaReady?: unknown
  conversations?: unknown
}

export default function ChatInbox({ viewAsActive }: { viewAsActive: boolean }) {
  const [schemaReady, setSchemaReady] = useState(true)
  const [conversations, setConversations] = useState<ChatConversationSummary[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const response = await fetch('/api/chat', { cache: 'no-store' })
        const body = (await response.json().catch(() => null)) as InboxPayload | null
        if (!response.ok || cancelled) return
        setSchemaReady(body?.schemaReady !== false)
        setConversations(Array.isArray(body?.conversations) ? body.conversations.filter(isSummary) : [])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    const timer = window.setInterval(() => {
      void load()
    }, 12_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  if (viewAsActive) {
    return (
      <p className="text-sm leading-relaxed text-[var(--muted)]">
        In der Kunden-Ansicht sind private Chats nicht sichtbar. Jede Person sieht nur die eigenen Unterhaltungen.
      </p>
    )
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-light text-white">Chat</h1>
        <Link href="/chat/neu" className={btnPrimary}>
          Neu
        </Link>
      </div>

      {!schemaReady ? (
        <p className="text-sm text-[var(--muted)]">Der Chat ist noch nicht eingerichtet.</p>
      ) : loading ? (
        <p className="text-sm text-[var(--muted)]">Unterhaltungen werden geladen…</p>
      ) : conversations.length === 0 ? (
        <p className="text-sm leading-relaxed text-[var(--muted)]">
          Noch keine Unterhaltung. Tippe auf Neu und wähle eine Person.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--hairline)] overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--card)]">
          {conversations.map((item) => (
            <li key={item.id}>
              <Link href={`/chat/${item.id}`} className="flex items-start justify-between gap-3 px-4 py-3 transition hover:bg-white/5">
                <span className="min-w-0">
                  <span className={`block truncate text-sm ${item.unreadCount > 0 ? 'font-medium text-white' : 'text-white/90'}`}>
                    {item.counterpartName}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">
                    {item.kind === 'customer' && item.companyName
                      ? item.companyName
                      : item.kind === 'internal'
                        ? 'Intern'
                        : 'Notiz'}
                    {item.lastMessagePreview ? ` · ${item.lastMessagePreview}` : ''}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-[11px] text-white/45">
                    {item.lastMessageAt ? formatNotificationTime(item.lastMessageAt) : ''}
                  </span>
                  {item.unreadCount > 0 ? (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[10px] font-medium leading-5 text-[var(--cta-text)]">
                      {item.unreadCount > 9 ? '9+' : item.unreadCount}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function isSummary(value: unknown): value is ChatConversationSummary {
  if (!value || typeof value !== 'object') return false
  const row = value as ChatConversationSummary
  return typeof row.id === 'string' && typeof row.counterpartName === 'string'
}
