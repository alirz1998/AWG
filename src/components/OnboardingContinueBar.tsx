'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

export default function OnboardingContinueBar({ kind }: { kind: 'customer' | 'team' | null }) {
  const pathname = usePathname()
  const router = useRouter()
  if (pathname === '/onboarding' || pathname.startsWith('/onboarding/')) return null

  async function skip() {
    await fetch('/api/onboarding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'skip' }),
    })
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <div className="border-b border-[var(--hairline)] bg-[var(--card-alt)] px-4 py-2">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <Link href="/onboarding" className="text-sm text-white underline underline-offset-4">
          {kind === 'team' ? 'Zurück zur Tour' : 'Zurück zur Einführung'}
        </Link>
        <button type="button" onClick={skip} className="min-h-11 text-sm text-white underline underline-offset-4">
          Überspringen
        </button>
      </div>
    </div>
  )
}
