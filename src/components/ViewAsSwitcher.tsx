'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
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
  const rootRef = useRef<HTMLElement>(null)
  const listId = useId()
  const editorial = usePathname() === '/dashboard'
  const customerActive = viewAs !== null
  const demo = viewAs?.mode === 'demo'
  const firstLinked = companies.find((company) => company.linked)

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
  }, [open, customerActive, demo])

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

  const segment = 'inline-flex min-h-10 items-center px-3 text-sm font-medium transition'
  const selected = editorial ? 'rounded-full bg-[var(--awg-dark)] text-white' : 'rounded-full bg-white text-[#2a2920]'
  const idle = editorial
    ? 'rounded-full text-[var(--awg-dark)]/70 hover:text-[var(--awg-dark)]'
    : 'rounded-full text-white/80 hover:text-white'

  return (
    <header
      ref={rootRef}
      className={`sticky top-0 z-40 pt-[env(safe-area-inset-top)] backdrop-blur-md ${
        editorial
          ? 'border-b border-[var(--awg-hairline)] bg-[var(--awg-canvas)]/95'
          : 'border-b border-white/10 bg-[var(--background)]/95'
      }`}
    >
      <div className="flex items-center justify-end px-3 py-2 sm:px-5">
        <div
          className={`inline-flex max-w-full items-center rounded-full p-1 ${
            editorial ? 'bg-[var(--awg-canvas-muted)]' : 'bg-[var(--field)]'
          }`}
          role="group"
          aria-label="Arbeitsmodus"
        >
          <form action="/api/admin/view-as" method="POST" className="shrink-0">
            <input type="hidden" name="action" value="stop" />
            <button type="submit" className={`${segment} ${customerActive ? idle : selected}`} aria-pressed={!customerActive}>
              Admin
            </button>
          </form>

          <div
            className={`flex min-w-0 items-stretch overflow-hidden rounded-full ${
              customerActive ? (editorial ? 'bg-[var(--awg-dark)] text-white' : 'bg-white text-[#2a2920]') : ''
            }`}
          >
            {customerActive ? (
              <button
                type="button"
                className={`${segment} min-w-0 rounded-none bg-transparent ${editorial ? 'text-white' : 'text-[#2a2920]'}`}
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
              className={`inline-flex min-h-10 w-9 shrink-0 items-center justify-center text-base ${
                customerActive ? (editorial ? 'text-white' : 'text-[#2a2920]') : editorial ? 'text-[var(--awg-dark)]/70' : 'text-white/80'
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
      </div>

      {demo ? (
        <div className="flex h-9 items-center justify-between gap-3 overflow-hidden bg-[#e4d2b0] px-3 text-[#3a3224] sm:px-5">
          <p className="min-w-0 truncate text-xs font-medium" title={`Demo-Ansicht · Beispieldaten (${DEMO_COMPANY_NAME})`}>
            Demo-Ansicht · Beispieldaten ({DEMO_COMPANY_NAME})
          </p>
          {firstLinked ? (
            <StartForm
              target="company"
              companyId={firstLinked.id}
              className="inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full bg-[#3a3224] px-3 text-[11px] font-medium text-[#f6efe2]"
            >
              Zu echtem Kunden wechseln
            </StartForm>
          ) : (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full bg-[#3a3224] px-3 text-[11px] font-medium text-[#f6efe2]"
            >
              Zu echtem Kunden wechseln
            </button>
          )}
        </div>
      ) : null}

      {open ? (
        <div className="relative">
          <ul
            id={listId}
            className="absolute right-3 z-50 mt-1 max-h-[50vh] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl bg-white py-1 text-black shadow-lg sm:right-5"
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
                {DEMO_COMPANY_NAME} (Demo)
              </StartForm>
            </li>
            {companies.length === 0 ? (
              <li className="border-t border-black/5 px-4 py-3 text-sm text-black/60">Noch keine echten Firmen</li>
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
      ) : null}
    </header>
  )
}
