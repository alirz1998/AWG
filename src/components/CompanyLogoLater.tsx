'use client'

import { useState } from 'react'

export default function CompanyLogoLater({ initialUrl }: { initialUrl: string | null }) {
  const [logoUrl, setLogoUrl] = useState(initialUrl)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function upload(file: File | undefined) {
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

  return (
    <div className="mt-8 space-y-3">
      <h2 className="text-base font-medium text-white">Firmenlogo</h2>
      <p className="text-sm text-[var(--muted)]">Optional. PNG, JPG oder WebP, höchstens 2 MB.</p>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="Firmenlogo" className="h-16 w-auto rounded-xl border border-[var(--hairline)]" />
      ) : null}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={busy}
        className="block w-full text-sm text-white"
        onChange={(e) => upload(e.target.files?.[0])}
      />
      {error && <p className="text-sm text-red-300">{error}</p>}
    </div>
  )
}
