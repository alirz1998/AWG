'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import type { NavItem } from '@/lib/navigation'
import LogoutButton from '@/components/LogoutButton'

function groupItems(items: NavItem[]): { group: string | null; items: NavItem[] }[] {
  const groups: { group: string | null; items: NavItem[] }[] = []
  for (const item of items) {
    const key = item.group ?? null
    const last = groups[groups.length - 1]
    if (last && last.group === key) last.items.push(item)
    else groups.push({ group: key, items: [item] })
  }
  return groups
}

export default function NavMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const groups = groupItems(items)

  useEffect(() => {
    if (!open) return

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative flex justify-end">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Menü schließen' : 'Menü öffnen'}
        aria-expanded={open}
        className="flex h-10 w-12 items-center justify-center rounded-full border border-[var(--awg-hairline)] bg-white shadow-sm transition active:scale-90"
      >
        {open ? (
          <span className="text-lg leading-none text-[var(--awg-dark)]">✕</span>
        ) : (
          <span className="flex flex-col gap-1">
            <span className="block h-0.5 w-5 bg-[var(--awg-dark)]" />
            <span className="block h-0.5 w-5 bg-[var(--awg-dark)]" />
            <span className="block h-0.5 w-5 bg-[var(--awg-dark)]" />
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-20 max-h-[75vh] w-64 overflow-y-auto rounded-3xl border border-[var(--awg-hairline)] bg-white p-4 shadow-lg">
          <nav className="flex flex-col gap-1 text-left">
            {groups.map((section, i) =>
              section.group ? (
                <details key={section.group} className="group w-full">
                  <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-medium text-[var(--awg-dark)] marker:content-none transition hover:bg-[var(--awg-canvas-muted)]">
                    <span>{section.group}</span>
                    <span className="inline-block text-[var(--awg-muted)] transition-transform group-open:rotate-90">▸</span>
                  </summary>
                  <div className="flex flex-col gap-1 pb-1 pt-1">
                    {section.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className="block w-full rounded-2xl px-4 py-2.5 text-sm font-medium text-[var(--awg-dark)] transition hover:bg-[var(--awg-canvas-muted)]"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </details>
              ) : (
                <div key={i} className="flex w-full flex-col gap-1">
                  {section.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className="block w-full rounded-2xl px-4 py-2.5 text-sm font-medium text-[var(--awg-dark)] transition hover:bg-[var(--awg-canvas-muted)]"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              )
            )}
          </nav>
          <div className="mt-2 border-t border-[var(--awg-hairline)] pt-3">
            <LogoutButton tone="editorial" />
          </div>
        </div>
      )}
    </div>
  )
}
