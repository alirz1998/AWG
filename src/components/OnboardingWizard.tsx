'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import CustomerBrandingForm from '@/components/CustomerBrandingForm'
import OnboardingTour from '@/components/OnboardingTour'
import type { OnboardingView } from '@/lib/onboarding-server'
import { btnPrimary, btnSecondary, inputClass } from '@/lib/ui'

export default function OnboardingWizard({ initial }: { initial: OnboardingView }) {
  const router = useRouter()
  const [view] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const record = view.record
  const profile = view.profile

  const [firstName, setFirstName] = useState(profile?.firstName ?? '')
  const [lastName, setLastName] = useState(profile?.lastName ?? '')
  const [companyName, setCompanyName] = useState(profile?.companyName ?? '')
  const [contactFirstName, setContactFirstName] = useState(profile?.contactFirstName ?? '')
  const [contactLastName, setContactLastName] = useState(profile?.contactLastName ?? '')
  const [logoUrl, setLogoUrl] = useState(profile?.logoUrl ?? null)

  const step = record?.step ?? 'done'
  const tourIndex = record?.tour_index ?? 0

  const finished = !record || record.status === 'done' || record.status === 'skipped' || step === 'done'

  async function postAction(action: 'advance' | 'skip' | 'restart' | 'resume') {
    setBusy(true)
    setError(null)
    const response = await fetch('/api/onboarding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    const body = (await response.json().catch(() => null)) as { error?: string } | null
    setBusy(false)
    if (!response.ok) {
      setError(body?.error ?? 'Das hat gerade nicht geklappt.')
      return
    }
    router.refresh()
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const response = await fetch('/api/onboarding/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName, lastName, companyName, contactFirstName, contactLastName }),
    })
    const body = (await response.json().catch(() => null)) as { error?: string } | null
    setBusy(false)
    if (!response.ok) {
      setError(body?.error ?? 'Profil konnte nicht gespeichert werden.')
      return
    }
    router.refresh()
  }

  async function uploadLogo(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError(null)
    const form = new FormData()
    form.set('file', file)
    const response = await fetch('/api/onboarding/logo', { method: 'POST', body: form })
    const body = (await response.json().catch(() => null)) as { error?: string; logoUrl?: string | null } | null
    setBusy(false)
    if (!response.ok) {
      setError(body?.error ?? 'Logo konnte nicht gespeichert werden.')
      return
    }
    setLogoUrl(body?.logoUrl ?? null)
  }

  const firstTask = view.firstTask
  const greeting = useMemo(() => {
    const name = firstName.trim()
    return name ? `Hallo, ${name}` : 'Hallo'
  }, [firstName])

  if (!view.available) {
    return (
      <div className="mx-auto max-w-lg px-4 py-8">
        <h1 className="text-2xl font-light text-white">Portal</h1>
        <p className="mt-3 text-sm text-[var(--muted)]">Die Einführung ist hier noch nicht eingerichtet.</p>
        <Link href="/dashboard" className={`${btnPrimary} mt-6`}>
          Zur Übersicht
        </Link>
      </div>
    )
  }

  if (!record) {
    return (
      <div className="mx-auto max-w-lg px-4 py-8">
        <h1 className="text-2xl font-light text-white">Tour</h1>
        <p className="mt-3 text-sm text-[var(--muted)]">Du kannst die kurze Tour jederzeit starten.</p>
        <button type="button" disabled={busy} onClick={() => postAction('restart')} className={`${btnPrimary} mt-6 w-full`}>
          Tour starten
        </button>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      </div>
    )
  }

  if (finished) {
    return (
      <div className="mx-auto max-w-lg px-4 py-8">
        <h1 className="text-2xl font-light text-white">Fertig</h1>
        <p className="mt-3 text-sm text-[var(--muted)]">Die Einführung ist abgeschlossen. Du kannst das Portal jetzt nutzen.</p>
        <Link href="/dashboard" className={`${btnPrimary} mt-6 w-full`}>
          Zur Übersicht
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col px-4 py-6">
      {view.kind === 'customer' && step === 'profile' ? (
        <form onSubmit={saveProfile} className="space-y-4 rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--muted)]">Profil</p>
              <h1 className="mt-2 text-2xl font-light text-white">{greeting}</h1>
            </div>
            <button type="button" onClick={() => postAction('skip')} className="min-h-11 text-sm text-white underline">
              Überspringen
            </button>
          </div>
          <p className="text-sm text-[var(--muted)]">Bitte kurz prüfen. Das Logo kannst du auch später ergänzen.</p>
          {profile?.kundennummer ? (
            <p className="text-sm text-[var(--muted-strong)]">Kundennummer: {profile.kundennummer}</p>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm text-[var(--muted)]">
              Vorname
              <input className={inputClass} required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </label>
            <label className="text-sm text-[var(--muted)]">
              Nachname
              <input className={inputClass} required value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </label>
          </div>
          <label className="block text-sm text-[var(--muted)]">
            Firma
            <input className={inputClass} required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm text-[var(--muted)]">
              Ansprechperson Vorname
              <input
                className={inputClass}
                required
                value={contactFirstName}
                onChange={(e) => setContactFirstName(e.target.value)}
              />
            </label>
            <label className="text-sm text-[var(--muted)]">
              Ansprechperson Nachname
              <input
                className={inputClass}
                required
                value={contactLastName}
                onChange={(e) => setContactLastName(e.target.value)}
              />
            </label>
          </div>
          <label className="block text-sm text-[var(--muted)]">
            Logo (optional)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="mt-2 block w-full text-sm text-white"
              onChange={(e) => uploadLogo(e.target.files?.[0])}
            />
          </label>
          {logoUrl ? (
            // Signed URLs kommen aus dem privaten Bucket.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="Firmenlogo" className="h-16 w-auto rounded-xl border border-[var(--hairline)]" />
          ) : null}
          {error && <p className="text-sm text-red-300">{error}</p>}
          <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
            {busy ? 'Wird gespeichert...' : 'Weiter'}
          </button>
        </form>
      ) : null}

      {view.kind === 'customer' && step === 'profile' ? (
        <div className="mt-4 rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-5">
          <CustomerBrandingForm initialColors={[]} initialLink="" moodboardUrl={null} />
        </div>
      ) : null}

      {step === 'tour' ? (
        <div className="space-y-3">
          <OnboardingTour
            steps={view.steps}
            index={tourIndex}
            busy={busy}
            onNext={() => postAction('advance')}
            onSkip={() => postAction('skip')}
          />
          {error && <p className="text-sm text-red-300">{error}</p>}
        </div>
      ) : null}

      {view.kind === 'customer' && step === 'first_task' ? (
        <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--muted)]">Erste Aufgabe</p>
            <button type="button" onClick={() => postAction('skip')} className="min-h-11 text-sm text-white underline">
              Überspringen
            </button>
          </div>
          <h1 className="mt-4 text-2xl font-light text-white">{firstTask?.title ?? 'Alles bereit'}</h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
            {firstTask?.body ?? 'Du kannst das Portal jetzt nutzen.'}
          </p>
          <div className="mt-6 flex flex-col gap-2">
            {firstTask?.href && firstTask.actionLabel ? (
              <Link href={firstTask.href} className={`${btnSecondary} w-full`}>
                {firstTask.actionLabel}
              </Link>
            ) : null}
            <button type="button" disabled={busy} onClick={() => postAction('advance')} className={`${btnPrimary} w-full`}>
              Fertig
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        </section>
      ) : null}
    </div>
  )
}
