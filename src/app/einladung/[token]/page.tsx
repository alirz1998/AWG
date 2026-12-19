'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import AwgLogo from '@/components/AwgLogo'
import { createClient } from '@/lib/supabase/client'

type InvitePreview = {
  email: string
  kind: 'customer' | 'team'
  companyName: string | null
  projectLabel: string | null
  roleLabel: string | null
  expired: boolean
  accepted: boolean
}

export default function AcceptInvitePage() {
  const { token } = useParams<{ token: string }>()
  const [vorname, setVorname] = useState('')
  const [nachname, setNachname] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [preview, setPreview] = useState<InvitePreview | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/invitations/${token}`)
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as InvitePreview | { error?: string } | null
        if (cancelled) return
        if (!response.ok || !body || !('email' in body)) {
          setPreviewError('Diese Einladung ist ungültig oder nicht mehr verfügbar.')
          return
        }
        setPreview(body)
        setEmail(body.email)
      })
      .catch(() => {
        if (!cancelled) setPreviewError('Die Einladung konnte gerade nicht geladen werden.')
      })
    return () => {
      cancelled = true
    }
  }, [token])

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { vorname, nachname },
        emailRedirectTo: `${window.location.origin}/einladung/${token}/bestaetigt`,
      },
    })

    if (signUpError || !data.user) {
      setLoading(false)
      setError('Registrierung fehlgeschlagen. Ist die E-Mail schon vergeben?')
      return
    }

    if (data.session) {
      const { error: acceptError } = await supabase.rpc('accept_invitation', {
        p_token: token,
      })

      setLoading(false)

      if (acceptError) {
        setError('Konto wurde erstellt, aber die Einladung konnte nicht zugeordnet werden.')
        return
      }

      window.location.href = '/dashboard'
      return
    }

    setLoading(false)
    setAwaitingConfirmation(true)
  }

  const blocked = Boolean(preview?.expired || preview?.accepted)
  const intro =
    preview?.kind === 'team'
      ? 'Lege dein AWG-Team-Konto an, um das Portal zu nutzen.'
      : preview?.companyName
        ? `Lege dein Konto für ${preview.companyName} an, um mit dem Onboarding zu starten.`
        : 'Lege dein Konto an, um mit dem Onboarding zu starten.'

  if (awaitingConfirmation) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4">
        <div className="w-full max-w-sm space-y-3 rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-8 text-center">
          <AwgLogo className="mx-auto h-12 w-auto" />
          <h1 className="text-2xl font-light text-white">Fast geschafft</h1>
          <p className="text-sm text-[var(--muted)]">
            Wir haben dir eine E-Mail geschickt. Klick auf den Bestätigungslink darin, danach bist du automatisch
            zugeordnet.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 py-10">
      <form
        onSubmit={handleSignup}
        className="w-full max-w-sm space-y-4 rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-8"
      >
        <AwgLogo className="mx-auto h-12 w-auto" />
        <h1 className="text-2xl font-light text-white">Willkommen bei AWG</h1>
        <p className="text-sm text-[var(--muted)]">{intro}</p>
        {preview?.projectLabel || preview?.roleLabel ? (
          <p className="text-xs tracking-wide text-[var(--muted-strong)]">
            {[preview.projectLabel, preview.roleLabel].filter(Boolean).join(' · ')}
          </p>
        ) : null}

        {previewError && <p className="text-sm text-red-300">{previewError}</p>}
        {preview?.expired && <p className="text-sm text-red-300">Diese Einladung ist abgelaufen.</p>}
        {preview?.accepted && <p className="text-sm text-red-300">Diese Einladung wurde bereits angenommen.</p>}

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-sm font-medium text-[var(--muted)]">Vorname</label>
            <input
              type="text"
              required
              value={vorname}
              onChange={(e) => setVorname(e.target.value)}
              className="mt-1 w-full rounded-full border border-[var(--hairline)] bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-[var(--muted)]">Nachname</label>
            <input
              type="text"
              required
              value={nachname}
              onChange={(e) => setNachname(e.target.value)}
              className="mt-1 w-full rounded-full border border-[var(--hairline)] bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
            />
          </div>
        </div>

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
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-full border border-[var(--hairline)] bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
          />
        </div>

        {error && <p className="text-sm text-red-300">{error}</p>}

        <button
          type="submit"
          disabled={loading || blocked || Boolean(previewError)}
          className="w-full rounded-full bg-[var(--cta)] px-4 py-3 font-medium text-[var(--cta-text)] transition active:scale-95 disabled:opacity-50 disabled:active:scale-100"
        >
          {loading ? 'Wird angelegt...' : 'Konto erstellen'}
        </button>
      </form>
    </div>
  )
}
