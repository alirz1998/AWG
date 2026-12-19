'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

export function AnimatedNumber({ value, delay = 0 }: { value: number; delay?: number }) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    let raf = 0
    const timer = setTimeout(() => {
      const duration = 600
      const start = performance.now()
      function tick(now: number) {
        const progress = Math.min((now - start) / duration, 1)
        setDisplay(Math.round(progress * value))
        if (progress < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, delay)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
    }
  }, [value, delay])

  return <span className="tabular-nums">{display}</span>
}

export default function DashboardCard({
  href,
  label,
  hint,
  children,
}: {
  href: string
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className="flex min-h-[7.5rem] flex-col justify-between rounded-2xl border border-[var(--awg-hairline)] bg-[var(--card)] px-4 py-4 transition hover:border-white/25 hover:bg-[var(--card-raised)] active:scale-[0.99] sm:min-h-[8.25rem] sm:px-5 sm:py-5"
    >
      <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--awg-muted)]">{label}</span>
      <span className="mt-4 flex min-w-0 flex-col gap-1">
        <span className="truncate text-[1.65rem] font-light leading-none tracking-tight text-[var(--foreground)] sm:text-3xl">
          {children}
        </span>
        {hint ? <span className="truncate text-sm text-[var(--awg-muted-strong)]">{hint}</span> : null}
      </span>
    </Link>
  )
}
