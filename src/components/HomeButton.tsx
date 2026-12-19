'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { HomeIcon } from '@/components/icons'

export default function HomeButton() {
  const editorial = usePathname() === '/dashboard'

  return (
    <Link
      href="/dashboard"
      aria-label="Zum Dashboard"
      className={`fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-[calc(1.5rem+env(safe-area-inset-right))] z-30 flex h-11 w-11 items-center justify-center rounded-full shadow-lg transition active:scale-90 ${
        editorial
          ? 'border border-[var(--awg-hairline)] bg-white text-[var(--awg-dark)]'
          : 'bg-[var(--card)]'
      }`}
    >
      <HomeIcon className="h-5 w-5" />
    </Link>
  )
}
