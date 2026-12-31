'use client'

import { useEffect, useState } from 'react'

export default function ChatUnreadBadge({ companyId }: { companyId?: string }) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const response = await fetch('/api/chat', { cache: 'no-store' })
        const body = (await response.json().catch(() => null)) as {
          unreadTotal?: unknown
          unreadByCompany?: Record<string, unknown>
        } | null
        if (!response.ok || cancelled) return
        if (companyId) {
          const value = body?.unreadByCompany?.[companyId]
          setCount(typeof value === 'number' ? value : 0)
          return
        }
        setCount(typeof body?.unreadTotal === 'number' ? body.unreadTotal : 0)
      } catch {
        // Badge bleibt still, wenn das Netz kurz fehlt.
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
  }, [companyId])

  if (count <= 0) return null
  return (
    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[10px] font-medium leading-5 text-[var(--cta-text)]">
      {count > 9 ? '9+' : count}
    </span>
  )
}
