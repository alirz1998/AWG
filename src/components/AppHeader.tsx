import Link from 'next/link'
import NavMenu from '@/components/NavMenu'
import type { NavItem } from '@/lib/navigation'

export default function AppHeader({
  kundennummer,
  menuItems,
  withSafeArea = true,
}: {
  kundennummer: string | null
  menuItems: NavItem[]
  withSafeArea?: boolean
}) {
  return (
    <header
      className={`border-b border-[var(--awg-hairline)] bg-[var(--background)]/95 backdrop-blur-md ${
        withSafeArea ? 'pt-[env(safe-area-inset-top)]' : ''
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/dashboard" aria-label="Zur Übersicht" className="inline-flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/AWG_logo_weis.png" alt="AWG" className="h-8 w-auto sm:h-9" />
        </Link>
        <div className="flex items-center gap-2">
          {kundennummer ? (
            <span className="rounded-full border border-[var(--awg-hairline)] px-3 py-1.5 text-xs tracking-[0.08em] text-[var(--awg-muted-strong)]">
              {kundennummer}
            </span>
          ) : null}
          {menuItems.length > 0 ? <NavMenu items={menuItems} /> : null}
        </div>
      </div>
    </header>
  )
}
