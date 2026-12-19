'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  CalendarIcon,
  FolderIcon,
  HomeIcon,
  InvoiceIcon,
  MenuIcon,
  TargetIcon,
  UserIcon,
} from '@/components/icons'
import NavMenu from '@/components/NavMenu'
import type { PortalTab } from '@/lib/portal-nav'
import type { NavItem } from '@/lib/navigation'

const ICONS = {
  home: HomeIcon,
  folder: FolderIcon,
  calendar: CalendarIcon,
  target: TargetIcon,
  user: UserIcon,
  menu: MenuIcon,
  invoice: InvoiceIcon,
} as const

function isActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard'
  if (href === '/projekt') return pathname === '/projekt' || pathname.startsWith('/projekt/')
  if (href === '/admin/buchhaltung') return pathname.startsWith('/admin/buchhaltung')
  if (href === '#menu') return false
  return pathname === href || pathname.startsWith(`${href}/`)
}

export default function BottomNav({
  tabs,
  menuItems,
}: {
  tabs: PortalTab[]
  menuItems: NavItem[]
}) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  if (tabs.length === 0) return null

  return (
    <>
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--awg-hairline)] bg-[var(--background)]/95 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-1 pt-1.5">
          {tabs.map((tab) => {
            const Icon = ICONS[tab.icon]
            const active = tab.icon === 'menu' ? menuOpen : isActive(pathname, tab.href)
            const className = `flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] transition ${
              active ? 'text-[var(--foreground)]' : 'text-[var(--awg-muted)]'
            }`

            if (tab.icon === 'menu') {
              return (
                <button
                  key={tab.label}
                  type="button"
                  className={className}
                  aria-expanded={menuOpen}
                  aria-label="Menü öffnen"
                  onClick={() => setMenuOpen(true)}
                >
                  <Icon className="h-5 w-5" />
                  <span className="truncate">{tab.shortLabel}</span>
                </button>
              )
            }

            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch={false}
                aria-current={active ? 'page' : undefined}
                className={className}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate">{tab.shortLabel}</span>
              </Link>
            )
          })}
        </div>
      </nav>

      {menuOpen ? (
        <div className="lg:hidden">
          <button
            type="button"
            aria-label="Menü schließen"
            className="fixed inset-0 z-[45] bg-black/50"
            onClick={() => setMenuOpen(false)}
          />
          <div className="fixed inset-x-3 bottom-[calc(var(--bottom-nav)+0.75rem)] z-50">
            <NavMenu items={menuItems} defaultOpen onClose={() => setMenuOpen(false)} embedded />
          </div>
        </div>
      ) : null}
    </>
  )
}
