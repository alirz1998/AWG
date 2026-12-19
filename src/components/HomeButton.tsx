import Link from 'next/link'
import { HomeIcon } from '@/components/icons'

export default function HomeButton() {
  return (
    <Link
      href="/dashboard"
      aria-label="Zum Dashboard"
      className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-[calc(1.5rem+env(safe-area-inset-right))] z-30 hidden h-11 w-11 items-center justify-center rounded-full border border-[var(--awg-hairline)] bg-[var(--card)] text-[var(--foreground)] shadow-lg transition active:scale-90 lg:flex"
    >
      <HomeIcon className="h-5 w-5" />
    </Link>
  )
}
