'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import AwgLogo from '@/components/AwgLogo'
import LegalLinks from '@/components/LegalLinks'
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
  const [existingUser, setExistingUser] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const supabase = createClient()
        const {
          data: { user },
        } = await supabase.auth.getUser()

        const response = await fetch(`/api/invitations/${token}`)
        const body = (await response.json().catch(() => null)) as InvitePreview | { error?: string } | null
        if (cancelled) return
        if (!response.ok || !body || !('email' in body)) {
          setPreviewError('Diese Einladung ist ungültig oder nicht mehr verfügbar.')
          return
        }
        setPreview(body)
        setEmail(body.email)

        if (user?.email && !body.expired && !body.accepted) {
          const accepted = await fetch(`/api/invitations/${token}/accept`, { method: 'POST' })
          const acceptBody = (await accepted.json().catch(() => null)) as { redirect?: string; error?: string } | null
          if (cancelled) return
          if (accepted.ok) {
            window.location.href = acceptBody?.redirect || '/dashboard'
            return
          }
          if (acceptBody?.error) setError(acceptBody.error)
        }
      } catch {
        if (!cancelled) setPreviewError('Die Einladung konnte gerade nicht geladen werden.')
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [token])

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setExistingUser(false)

    try {
      const response = await fetch(`/api/invitations/${token}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          vorname,
          nachname,
        }),
      })
      const body = (await response.json().catch(() => null)) as
        | { ok?: boolean; redirect?: string; error?: string; code?: string; notice?: string }
        | null

      if (!response.ok) {
        setLoading(false)
        if (body?.code === 'existing_user') {
          setExistingUser(true)
          setError(body.error ?? 'Für diese E-Mail-Adresse gibt es bereits ein Konto. Bitte melde dich an.')
          return
        }
        setError(body?.error ?? 'Registrierung fehlgeschlagen.')
        return
      }

      window.location.href = body?.redirect || '/dashboard'
    } catch {
      setLoading(false)
      setError('Die Registrierung konnte gerade nicht abgeschlossen werden.')
    }
  }

  const blocked = Boolean(preview?.expired || preview?.accepted)
  const emailLocked = Boolean(preview?.email)
  const intro =
    preview?.kind === 'team'
      ? 'Lege dein AWG-Team-Konto an, um das Portal zu nutzen.'
      : preview?.companyName
        ? `Lege dein Konto für ${preview.companyName} an, um mit dem Onboarding zu starten.`
        : 'Lege dein Konto an, um mit dem Onboarding zu starten.'
  const loginHref = `/login?next=${encodeURIComponent(`/einladung/${token}`)}`

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] px-4 py-10">
      <div className="flex flex-1 items-center justify-center">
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
            readOnly={emailLocked}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-full border border-[var(--hairline)] bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40 read-only:opacity-80"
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
        {existingUser && (
          <p className="text-sm text-[var(--muted)]">
            <Link href={loginHref} className="underline">
              Zur Anmeldung
            </Link>
          </p>
        )}

          <button
            type="submit"
            disabled={loading || blocked || Boolean(previewError)}
            className="w-full rounded-full bg-[var(--cta)] px-4 py-3 font-medium text-[var(--cta-text)] transition active:scale-95 disabled:opacity-50 disabled:active:scale-100"
          >
            {loading ? 'Wird angelegt...' : 'Konto erstellen'}
          </button>
        </form>
      </div>
      <LegalLinks className="pt-8" />
    </div>
  )
}
