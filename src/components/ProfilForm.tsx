'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function ProfilForm({
  email,
  initialVorname,
  initialNachname,
  readOnly,
  hint,
}: {
  email: string
  initialVorname: string
  initialNachname: string
  readOnly: boolean
  hint: string | null
}) {
  const [vorname, setVorname] = useState(initialVorname)
  const [nachname, setNachname] = useState(initialNachname)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (readOnly) return

    setLoading(true)
    setError(null)
    setSuccess(false)

    const supabase = createClient()
    const { error: updateError } = await supabase.auth.updateUser({
      data: { vorname, nachname },
    })

    setLoading(false)

    if (updateError) {
      setError('Name konnte nicht gespeichert werden.')
      return
    }

    setSuccess(true)
  }

  return (
    <div className="mx-auto max-w-lg p-4 sm:p-8">
      <Link href="/dashboard" className="text-sm text-white/60 underline">
        ← Zurück zum Dashboard
      </Link>
      <h1 className="mb-1 mt-4 text-2xl font-light">Profil</h1>
      <p className="mb-6 text-sm text-white/70">{email}</p>
      {hint && <p className="mb-4 text-sm text-white/70">{hint}</p>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium" htmlFor="vorname">
            Vorname
          </label>
          <input
            id="vorname"
            type="text"
            required
            value={vorname}
            onChange={(e) => setVorname(e.target.value)}
            readOnly={readOnly}
            className="mt-1 min-h-11 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40 read-only:text-white/80"
          />
        </div>

        <div>
          <label className="block text-sm font-medium" htmlFor="nachname">
            Nachname
          </label>
          <input
            id="nachname"
            type="text"
            required
            value={nachname}
            onChange={(e) => setNachname(e.target.value)}
            readOnly={readOnly}
            className="mt-1 min-h-11 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40 read-only:text-white/80"
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}
        {success && <p className="text-sm text-green-400">Gespeichert!</p>}

        <button
          type="submit"
          disabled={loading || readOnly}
          className="min-h-11 w-full rounded-full bg-[var(--field)] px-4 py-3 font-medium text-white transition active:scale-95 active:brightness-90 disabled:opacity-50 disabled:active:scale-100"
        >
          {readOnly ? 'Speichern ist in der Vorschau deaktiviert' : loading ? 'Wird gespeichert...' : 'Speichern'}
        </button>
      </form>
    </div>
  )
}
