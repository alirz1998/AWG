'use client'

import { useState } from 'react'
import Link from 'next/link'
import AwgLogo from '@/components/AwgLogo'
import LegalLinks from '@/components/LegalLinks'
import { createClient } from '@/lib/supabase/client'
import { isValidResetEmail, PASSWORD_RESET_CONFIRMATION, passwordResetRedirect } from '@/lib/password-reset'

export default function PasswortVergessenPage() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError(null)
    if (!isValidResetEmail(email)) {
      setLoading(false)
      setError('Bitte eine gültige E-Mail-Adresse angeben.')
      return
    }

    const supabase = createClient()
    await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: passwordResetRedirect(window.location.origin),
    })
    setLoading(false)
    setDone(true)
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] px-4">
      <div className="flex flex-1 items-center justify-center py-10">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-sm space-y-4 rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-8"
        >
          <AwgLogo className="mx-auto h-12 w-auto" />
          <h1 className="text-2xl font-light text-white">Passwort vergessen</h1>
          <p className="text-sm text-[var(--muted)]">Gib deine E-Mail ein. Wir schicken dir einen Link.</p>
          <div>
            <label className="block text-sm font-medium text-[var(--muted)]">E-Mail</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-full border border-[var(--hairline)] bg-[var(--field)] px-5 py-3 text-white"
            />
          </div>
          {error && <p className="text-sm text-red-300">{error}</p>}
          {done && <p className="text-sm text-[var(--muted)]">{PASSWORD_RESET_CONFIRMATION}</p>}
          <button
            type="submit"
            disabled={loading || done}
            className="w-full rounded-full bg-[var(--cta)] px-4 py-3 font-medium text-[var(--cta-text)] disabled:opacity-50"
          >
            {loading ? 'Wird gesendet...' : 'Link schicken'}
          </button>
          <Link href="/login" className="block text-center text-sm text-[var(--muted)] underline">
            Zurück zur Anmeldung
          </Link>
        </form>
      </div>
      <LegalLinks className="pb-8" />
    </div>
  )
}
