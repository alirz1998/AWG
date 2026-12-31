'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import AwgLogo from '@/components/AwgLogo'
import LegalLinks from '@/components/LegalLinks'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })

    setLoading(false)

    if (error) {
      setError('E-Mail oder Passwort ist falsch.')
      return
    }

    const next = new URLSearchParams(window.location.search).get('next')
    const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
    router.push(safeNext)
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] px-4">
      <div className="flex flex-1 items-center justify-center py-10">
        <form
          onSubmit={handleLogin}
          className="relative w-full max-w-sm space-y-4 rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-8"
        >
          <AwgLogo className="mx-auto h-12 w-auto" />
          <h1 className="text-2xl font-light text-white">Anmelden</h1>

          <div>
            <label className="block text-sm font-medium text-[var(--muted)]">E-Mail</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-full border border-[var(--hairline)] bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--muted)]">Passwort</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-full border border-[var(--hairline)] bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
            />
          </div>

          {error && <p className="text-sm text-red-300">{error}</p>}

          <Link href="/passwort-vergessen" className="block text-sm text-[var(--muted)] underline">
            Passwort vergessen
          </Link>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[var(--cta)] px-4 py-3 font-medium text-[var(--cta-text)] transition active:scale-95 disabled:opacity-50 disabled:active:scale-100"
          >
            {loading ? 'Wird geprüft...' : 'Anmelden'}
          </button>
        </form>
      </div>
      <LegalLinks className="pb-8" />
    </div>
  )
}
