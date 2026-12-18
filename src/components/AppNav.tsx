'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/dashboard', label: 'Übersicht' },
  { href: '/content-kalender', label: 'Content-Kalender' },
] as const

function isActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard'
  return pathname === href || pathname.startsWith(`${href}/`)
}

function NavLink({
  href,
  label,
  active,
  variant,
}: {
  href: string
  label: string
  active: boolean
  variant: 'sidebar' | 'mobile'
}) {
  const shared = active ? 'bg-[var(--field)] font-medium text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'
  const shape =
    variant === 'sidebar'
      ? 'min-h-11 w-full justify-start rounded-2xl px-3'
      : 'min-h-11 flex-1 justify-center rounded-full px-2'
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={active ? 'page' : undefined}
      className={`inline-flex items-center text-sm transition active:scale-[0.99] ${shape} ${shared}`}
    >
      {label}
    </Link>
  )
}

export default function AppNav({ placement }: { placement: 'sidebar' | 'mobile' }) {
  const pathname = usePathname()

  if (placement === 'sidebar') {
    return (
      <nav
        aria-label="Hauptnavigation"
        className="sticky top-[var(--staff-bar,0px)] hidden h-[calc(100dvh-var(--staff-bar,0px))] w-56 shrink-0 flex-col gap-1 border-r border-white/10 px-3 py-6 lg:flex"
      >
        {LINKS.map((link) => (
          <NavLink
            key={link.href}
            href={link.href}
            label={link.label}
            active={isActive(pathname, link.href)}
            variant="sidebar"
          />
        ))}
      </nav>
    )
  }

  return (
    <nav
      aria-label="Hauptnavigation"
      className="sticky top-[var(--staff-bar,0px)] z-30 flex gap-1 border-b border-white/10 bg-[var(--background)]/95 px-3 pb-2 backdrop-blur-md lg:hidden"
      style={{ paddingTop: 'calc(0.5rem + max(0px, env(safe-area-inset-top) - var(--staff-bar, 0px)))' }}
    >
      {LINKS.map((link) => (
        <NavLink
          key={link.href}
          href={link.href}
          label={link.label}
          active={isActive(pathname, link.href)}
          variant="mobile"
        />
      ))}
    </nav>
  )
}
