'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { ViewAsState } from '@/lib/view-as'
import { DEMO_COMPANY_NAME } from '@/lib/demo-customer'

type CompanyOption = { id: string; name: string; linked?: boolean }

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
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const customerActive = viewAs !== null
  const demo = viewAs?.mode === 'demo'
  const firstLinked = companies.find((company) => company.linked)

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

  const segment = 'inline-flex min-h-9 items-center px-2.5 text-xs font-medium transition sm:min-h-10 sm:px-3 sm:text-sm'
  const selected = 'rounded-full bg-[var(--cta)] text-[var(--cta-text)]'
  const idle = 'rounded-full text-[var(--muted)] hover:text-white'

  return (
    <div ref={rootRef} className="relative">
      <div className="inline-flex max-w-full items-center rounded-full border border-[var(--hairline)] bg-[var(--card)] p-1" role="group" aria-label="Arbeitsmodus">
        <form action="/api/admin/view-as" method="POST" className="shrink-0">
          <input type="hidden" name="action" value="stop" />
          <button type="submit" className={`${segment} ${customerActive ? idle : selected}`} aria-pressed={!customerActive}>
            Admin
          </button>
        </form>

        <div className={`flex min-w-0 items-stretch overflow-hidden rounded-full ${customerActive ? 'bg-[var(--cta)] text-[var(--cta-text)]' : ''}`}>
          {customerActive ? (
            <button
              type="button"
              className={`${segment} min-w-0 rounded-none bg-transparent text-[var(--cta-text)]`}
              aria-expanded={open}
              aria-controls={listId}
              onClick={() => setOpen((value) => !value)}
            >
              Kunden-Ansicht
            </button>
          ) : (
            <StartForm target="demo" className={`${segment} ${idle} rounded-none bg-transparent`} formClassName="min-w-0">
              Kunden-Ansicht
            </StartForm>
          )}
          <button
            type="button"
            className={`inline-flex min-h-9 w-8 shrink-0 items-center justify-center text-sm sm:min-h-10 ${
              customerActive ? 'text-[var(--cta-text)]' : 'text-[var(--muted)]'
            }`}
            aria-label="Kundenfirma wählen"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((value) => !value)}
          >
            ▾
          </button>
        </div>
      </div>

      {demo && !open ? (
        <div className="absolute right-0 top-[calc(100%+0.45rem)] z-50">
          {firstLinked ? (
            <StartForm
              target="company"
              companyId={firstLinked.id}
              className="inline-flex h-8 items-center whitespace-nowrap rounded-full border border-[var(--hairline)] bg-[var(--card)] px-3 text-[11px] font-medium text-white"
            >
              Zu echtem Kunden wechseln
            </StartForm>
          ) : (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex h-8 items-center whitespace-nowrap rounded-full border border-[var(--hairline)] bg-[var(--card)] px-3 text-[11px] font-medium text-white"
            >
              Zu echtem Kunden wechseln
            </button>
          )}
        </div>
      ) : null}

      {open ? (
        <ul
          id={listId}
          className="absolute right-0 z-50 mt-2 max-h-[50vh] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-[var(--hairline)] bg-[var(--card)] py-1 text-white shadow-lg"
        >
          <li>
            <StartForm
              target="demo"
              formClassName="block"
              ariaCurrent={viewAs?.mode === 'demo'}
              className={`min-h-11 w-full px-4 py-3 text-left text-sm font-medium ${
                viewAs?.mode === 'demo' ? 'bg-white/10' : 'hover:bg-white/5'
              }`}
            >
              {DEMO_COMPANY_NAME} (Demo)
            </StartForm>
          </li>
          {companies.length === 0 ? (
            <li className="border-t border-[var(--hairline)] px-4 py-3 text-sm text-[var(--muted)]">Noch keine echten Firmen</li>
          ) : (
            companies.map((company) => {
              const current = viewAs?.mode === 'company' && viewAs.companyId === company.id
              return (
                <li key={company.id} className="border-t border-[var(--hairline)]">
                  <StartForm
                    target="company"
                    companyId={company.id}
                    formClassName="block"
                    ariaCurrent={current}
                    className={`min-h-11 w-full px-4 py-3 text-left text-sm font-medium ${
                      current ? 'bg-white/10' : 'hover:bg-white/5'
                    }`}
                  >
                    {company.name} (Nur Lesen)
                  </StartForm>
                </li>
              )
            })
          )}
        </ul>
      ) : null}
    </div>
  )
}
