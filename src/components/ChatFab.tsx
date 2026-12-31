'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { MessageIcon } from '@/components/icons'

export default function ChatFab({ enabled }: { enabled: boolean }) {
  const pathname = usePathname()
  const [count, setCount] = useState(0)
  const onChatPage = pathname === '/chat' || pathname.startsWith('/chat/')

  useEffect(() => {
    if (!enabled || onChatPage) return
    let cancelled = false
    async function load() {
      try {
        const response = await fetch('/api/chat', { cache: 'no-store' })
        const body = (await response.json().catch(() => null)) as { unreadTotal?: unknown } | null
        if (!response.ok || cancelled) return
        setCount(typeof body?.unreadTotal === 'number' ? body.unreadTotal : 0)
      } catch {
        // Der Button bleibt ohne Zahl, wenn das Netz kurz fehlt.
      }
    }
    void load()
    const timer = window.setInterval(() => {
      void load()
    }, 20_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [enabled, onChatPage])

  if (!enabled || onChatPage) return null

  const badge = count > 9 ? '9+' : count > 0 ? String(count) : null

  return (
    <Link
      href="/chat"
      data-tour="chat"
      aria-label={badge ? `Chat, ${count} ungelesen` : 'Chat'}
      className="fixed right-4 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--card)] text-white shadow-lg transition hover:bg-[var(--card-alt)] bottom-[calc(5.5rem+env(safe-area-inset-bottom))] lg:bottom-6 lg:right-6"
    >
      <MessageIcon className="h-6 w-6" />
      {badge ? (
        <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-white px-1 text-[10px] font-medium leading-5 text-[var(--cta-text)]">
          {badge}
        </span>
      ) : null}
    </Link>
  )
}
