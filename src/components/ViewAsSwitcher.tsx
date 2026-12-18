'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ViewAsState } from '@/lib/view-as'

type CompanyOption = { id: string; name: string }

function StartForm({
  target,
  companyId,
  className,
  formClassName,
  children,
  ariaCurrent,
}: {
  target: 'demo' | 'company'
  companyId?: string
  className: string
  formClassName?: string
  children: ReactNode
  ariaCurrent?: boolean
}) {
  return (
    <form action="/api/admin/view-as" method="POST" className={formClassName}>
      <input type="hidden" name="action" value="start" />
      <input type="hidden" name="target" value={target} />
      {companyId ? <input type="hidden" name="companyId" value={companyId} /> : null}
      <button type="submit" className={className} aria-current={ariaCurrent ? 'true' : undefined}>
        {children}
      </button>
    </form>
  )
}

export default function ViewAsSwitcher({
  viewAs,
  companies,
}: {
  viewAs: ViewAsState | null
  companies: CompanyOption[]
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLElement>(null)
  const listId = useId()
  const pathname = usePathname()
  const customerActive = viewAs !== null
  const onContentCalendar = pathname === '/content-kalender'

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const applyHeight = () => {
      document.documentElement.style.setProperty('--staff-bar', `${root.offsetHeight}px`)
    }
    applyHeight()
    const observer = new ResizeObserver(applyHeight)
    observer.observe(root)
    return () => {
      observer.disconnect()
      document.documentElement.style.removeProperty('--staff-bar')
    }
  }, [open, customerActive])

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const adminClass = customerActive
    ? 'min-h-11 rounded-full border border-black/30 bg-transparent px-3 text-sm font-semibold text-black'
    : 'min-h-11 rounded-full bg-white px-3 text-sm font-semibold text-black'
  const customerClass = customerActive
    ? 'min-h-11 min-w-0 flex-1 truncate bg-black px-3 text-sm font-semibold text-white'
    : 'min-h-11 w-full truncate border border-white/40 bg-transparent px-3 text-sm font-semibold text-white'
  const chevronClass = customerActive
    ? 'min-h-11 w-11 shrink-0 border-l border-white/20 bg-black text-lg text-white'
    : 'min-h-11 w-11 shrink-0 border border-l-0 border-white/40 bg-transparent text-lg text-white'

  return (
    <header
      ref={rootRef}
      className={`sticky top-0 z-40 ${customerActive ? 'bg-amber-300 text-black' : 'bg-[#2a2920] text-white'}`}
    >
      <div className="mx-auto max-w-3xl px-3 py-2">
      <div className="flex items-center gap-2">
        <form action="/api/admin/view-as" method="POST" className="shrink-0">
          <input type="hidden" name="action" value="stop" />
          <button type="submit" className={adminClass} aria-pressed={!customerActive}>
            Admin
          </button>
        </form>

        <div className="flex min-w-0 flex-1 overflow-hidden rounded-full">
          {customerActive ? (
            <button
              type="button"
              className={customerClass}
              aria-expanded={open}
              aria-controls={listId}
              onClick={() => setOpen((value) => !value)}
            >
              Kunden-Ansicht
            </button>
          ) : (
            <StartForm target="demo" className={customerClass} formClassName="min-w-0 flex-1">
              Kunden-Ansicht
            </StartForm>
          )}
          <button
            type="button"
            className={chevronClass}
            aria-label="Kundenfirma wählen"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((value) => !value)}
          >
            ▾
          </button>
        </div>
      </div>

      {!customerActive ? (
        <div className="pt-2">
          <Link
            href="/content-kalender"
            prefetch={false}
            aria-current={onContentCalendar ? 'page' : undefined}
            className={`inline-flex min-h-11 max-w-full items-center rounded-full bg-white px-4 text-sm font-semibold text-black ${
              onContentCalendar ? 'ring-2 ring-white/70' : ''
            }`}
          >
            Content-Kalender
          </Link>
        </div>
      ) : null}

      {viewAs && (
        <p className="pt-2 text-sm font-semibold leading-snug">Kunden-Ansicht aktiv: {viewAs.bannerLabel}</p>
      )}

      {open && (
        <div className="pt-3">
          <ul
            id={listId}
            className="max-h-[50vh] overflow-y-auto rounded-2xl bg-white py-1 text-black shadow-lg"
          >
            <li>
              <StartForm
                target="demo"
                formClassName="block"
                ariaCurrent={viewAs?.mode === 'demo'}
                className={`min-h-11 w-full px-4 py-3 text-left text-sm font-medium ${
                  viewAs?.mode === 'demo' ? 'bg-amber-100' : 'hover:bg-black/5'
                }`}
              >
                AWG Demo GmbH (Demo)
              </StartForm>
            </li>
            {companies.length === 0 ? (
              <li className="px-4 py-3 text-sm text-black/60">Noch keine echten Firmen</li>
            ) : (
              companies.map((company) => {
                const current = viewAs?.mode === 'company' && viewAs.companyId === company.id
                return (
                  <li key={company.id} className="border-t border-black/5">
                    <StartForm
                      target="company"
                      companyId={company.id}
                      formClassName="block"
                      ariaCurrent={current}
                      className={`min-h-11 w-full px-4 py-3 text-left text-sm font-medium ${
                        current ? 'bg-amber-100' : 'hover:bg-black/5'
                      }`}
                    >
                      {company.name} (Nur Lesen)
                    </StartForm>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      )}
      </div>
    </header>
  )
}
