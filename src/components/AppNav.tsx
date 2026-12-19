'use client'

import { useEffect, useId, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import LogoutButton from '@/components/LogoutButton'
import {
  BriefcaseIcon,
  CalendarIcon,
  FolderIcon,
  HomeIcon,
  TargetIcon,
  UsersIcon,
} from '@/components/icons'
import {
  CUSTOMER_MORE_LINKS,
  STAFF_DESKTOP_LINKS,
  STAFF_MORE_LINKS,
  getBuchhaltungTabs,
  getCustomerTabs,
  getStaffTabs,
  type AppTab,
  type MoreLink,
} from '@/lib/navigation'
import type { PortalShell } from '@/lib/portal-shell'

function pathOnly(href: string): string {
  return href.split('?')[0] ?? href
}

function isActive(pathname: string, href: string, id: AppTab['id']): boolean {
  if (id === 'mehr') return false
  const path = pathOnly(href)
  if (path === '/dashboard') return pathname === '/dashboard'
  if (path === '/projekt') return pathname === '/projekt' || pathname.startsWith('/projekt/')
  if (path === '/admin/kunden') {
    return pathname === '/admin/kunden' || pathname.startsWith('/admin/kunden/') || pathname.startsWith('/admin/einladungen') || pathname.startsWith('/admin/leads')
  }
  if (path === '/admin/projekte') return pathname === '/admin/projekte' || pathname.startsWith('/admin/projekte/')
  if (path === '/admin/termine') {
    return pathname === '/admin/termine' || pathname.startsWith('/admin/kalender') || pathname.startsWith('/admin/meetings') || pathname.startsWith('/admin/deadlines')
  }
  return pathname === path || pathname.startsWith(`${path}/`)
}

function moreIsActive(pathname: string, links: MoreLink[]): boolean {
  return links.some((link) => pathname === link.href || pathname.startsWith(`${link.href}/`))
}

function TabIcon({ id, className }: { id: AppTab['id']; className?: string }) {
  if (id === 'uebersicht') return <HomeIcon className={className} />
  if (id === 'kunden') return <UsersIcon className={className} />
  if (id === 'projekte') return <FolderIcon className={className} />
  if (id === 'content') return <CalendarIcon className={className} />
  if (id === 'fragebogen') return <TargetIcon className={className} />
  if (id === 'buchhaltung') return <BriefcaseIcon className={className} />
  return <MoreIcon className={className} />
}

function MoreIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="6" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

function tabsFor(shell: PortalShell): AppTab[] {
  if (shell.kind === 'buchhaltung') return getBuchhaltungTabs()
  if (shell.kind === 'staff') return getStaffTabs(true)
  return getCustomerTabs({
    showContentKalender: shell.showContentKalender,
    projectId: shell.projectId ?? undefined,
    companyId: shell.companyId ?? undefined,
  })
}

function moreLinksFor(shell: PortalShell): MoreLink[] {
  if (shell.kind === 'buchhaltung') return []
  if (shell.kind === 'staff') return STAFF_MORE_LINKS
  return CUSTOMER_MORE_LINKS
}

function desktopLinksFor(shell: PortalShell): MoreLink[] {
  if (shell.kind === 'buchhaltung') return [{ label: 'Buchhaltung', href: '/admin/buchhaltung' }]
  if (shell.kind === 'staff') {
    return STAFF_DESKTOP_LINKS.filter((link) => link.href !== '/content-kalender' || shell.showContentKalender)
  }
  return [
    ...tabsFor(shell)
      .filter((tab) => tab.id !== 'mehr')
      .map((tab) => ({ label: tab.label === 'Content' ? 'Content-Kalender' : tab.label, href: tab.href })),
    { label: 'Kalender abonnieren', href: '/kalender-abo' },
  ]
}

export function AppHeader({
  shell,
  switcher,
}: {
  shell: PortalShell
  switcher?: ReactNode
}) {
  const pathname = usePathname()
  const links = desktopLinksFor(shell)

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--hairline)] bg-[var(--background)]/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <Link href="/dashboard" className="text-[1.65rem] font-light leading-none tracking-[0.12em] text-white" aria-label="AWG Übersicht">
          AWG
        </Link>
        <nav aria-label="Hauptnavigation" className="hidden min-w-0 flex-1 items-center justify-center gap-1 lg:flex">
          {links.map((link) => {
            const active =
              link.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname === pathOnly(link.href) || pathname.startsWith(`${pathOnly(link.href)}/`)
            return (
              <Link
                key={link.href}
                href={link.href}
                prefetch={false}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-10 items-center px-2.5 text-sm transition ${
                  active ? 'font-medium text-white underline decoration-white underline-offset-8' : 'text-[var(--muted)] hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            )
          })}
        </nav>
        <div className="flex items-center gap-2">
          {shell.badge ? (
            <span className="hidden rounded-full border border-[var(--hairline)] px-2.5 py-1 text-[11px] tracking-wide text-[var(--muted)] sm:inline-flex">
              {shell.badge}
            </span>
          ) : null}
          {switcher}
          {shell.kind !== 'guest' ? (
            <div className="hidden lg:block">
              <LogoutButton />
            </div>
          ) : null}
        </div>
      </div>
      {shell.badge ? (
        <div className="flex justify-end px-4 pb-2 sm:hidden">
          <span className="rounded-full border border-[var(--hairline)] px-2.5 py-1 text-[11px] tracking-wide text-[var(--muted)]">
            {shell.badge}
          </span>
        </div>
      ) : null}
    </header>
  )
}

export function BottomTabBar({ shell }: { shell: PortalShell }) {
  const pathname = usePathname()
  const tabs = tabsFor(shell)
  const moreLinks = moreLinksFor(shell)
  const [openPath, setOpenPath] = useState<string | null>(null)
  const open = openPath === pathname
  const sheetId = useId()
  const mehrActive = open || moreIsActive(pathname, moreLinks)

  useEffect(() => {
    document.documentElement.style.setProperty('--app-tabbar', '4.75rem')
    return () => {
      document.documentElement.style.removeProperty('--app-tabbar')
    }
  }, [])

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenPath(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  if (shell.kind === 'guest') return null

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Menü schließen" className="absolute inset-0 bg-black/50" onClick={() => setOpenPath(null)} />
          <div
            id={sheetId}
            role="dialog"
            aria-modal="true"
            aria-label="Mehr"
            className="absolute inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] mx-3 rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-2 shadow-2xl"
          >
            <nav className="flex flex-col">
              {moreLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex min-h-12 items-center rounded-xl px-4 text-sm text-white transition hover:bg-white/5"
                  onClick={() => setOpenPath(null)}
                >
                  {link.label}
                </Link>
              ))}
              <div className="mt-1 border-t border-[var(--hairline)] px-4 py-3">
                <LogoutButton />
              </div>
            </nav>
          </div>
        </div>
      ) : null}

      <nav
        aria-label="Hauptnavigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--hairline)] bg-[var(--background)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((tab) => {
            const active = tab.id === 'mehr' ? mehrActive : isActive(pathname, tab.href, tab.id)
            const className = `flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] ${
              active ? 'text-white' : 'text-[var(--muted)]'
            }`
            if (tab.id === 'mehr') {
              return (
                <li key={tab.id}>
                  <button
                    type="button"
                    className={`${className} w-full`}
                    aria-expanded={open}
                    aria-controls={sheetId}
                    onClick={() => setOpenPath((value) => (value === pathname ? null : pathname))}
                  >
                    <TabIcon id={tab.id} className="h-5 w-5" />
                    {tab.label}
                  </button>
                </li>
              )
            }
            return (
              <li key={tab.id}>
                <Link href={tab.href} prefetch={false} aria-current={active ? 'page' : undefined} className={className}>
                  <TabIcon id={tab.id} className="h-5 w-5" />
                  {tab.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
