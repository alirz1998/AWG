'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import AwgLogo from '@/components/AwgLogo'
import LegalLinks from '@/components/LegalLinks'
import { createClient } from '@/lib/supabase/client'
import { validateNewPassword } from '@/lib/password-reset'

export default function PasswortNeuPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data }) => {
      setReady(Boolean(data.session))
      if (!data.session) setError('Der Link ist ungültig oder abgelaufen. Bitte fordere einen neuen an.')
    })
  }, [])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const problem = validateNewPassword(password, repeat)
    if (problem) {
      setError(problem)
      return
    }
    setLoading(true)
    setError(null)
    const supabase = createClient()
    const { error: updateError } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (updateError) {
      setError('Das Passwort konnte nicht gespeichert werden.')
      return
    }
    router.push('/dashboard')
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] px-4">
      <div className="flex flex-1 items-center justify-center py-10">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-sm space-y-4 rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-8"
        >
          <AwgLogo className="mx-auto h-12 w-auto" />
          <h1 className="text-2xl font-light text-white">Neues Passwort</h1>
          <div>
            <label className="block text-sm font-medium text-[var(--muted)]">Passwort</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-full border border-[var(--hairline)] bg-[var(--field)] px-5 py-3 text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--muted)]">Passwort wiederholen</label>
            <input
              type="password"
              required
              minLength={8}
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
              className="mt-1 w-full rounded-full border border-[var(--hairline)] bg-[var(--field)] px-5 py-3 text-white"
            />
          </div>
          {error && <p className="text-sm text-red-300">{error}</p>}
          <button
            type="submit"
            disabled={loading || !ready}
            className="w-full rounded-full bg-[var(--cta)] px-4 py-3 font-medium text-[var(--cta-text)] disabled:opacity-50"
          >
            {loading ? 'Wird gespeichert...' : 'Passwort speichern'}
          </button>
          <Link href="/passwort-vergessen" className="block text-center text-sm text-[var(--muted)] underline">
            Neuen Link anfordern
          </Link>
        </form>
      </div>
      <LegalLinks className="pb-8" />
    </div>
  )
}
