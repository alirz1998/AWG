'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

function isActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard'
  if (href === '/projekt') return pathname === '/projekt' || pathname.startsWith('/projekt/')
  if (href === '/admin/buchhaltung') return pathname.startsWith('/admin/buchhaltung')
  return pathname === href || pathname.startsWith(`${href}/`)
}

export default function AppNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname()

  if (links.length === 0) return null

  return (
    <nav
      aria-label="Hauptnavigation"
      className="hidden border-b border-[var(--awg-hairline)] lg:block"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-6">
        {links.map((link) => {
          const active = isActive(pathname, link.href)
          return (
            <Link
              key={link.href}
              href={link.href}
              prefetch={false}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-12 items-center border-b-2 text-sm transition ${
                active
                  ? 'border-[var(--foreground)] font-medium text-[var(--foreground)]'
                  : 'border-transparent text-[var(--awg-muted-strong)] hover:text-[var(--foreground)]'
              }`}
            >
              {link.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
