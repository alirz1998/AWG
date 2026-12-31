'use client'

import { useState } from 'react'
import { btnPrimary, inputClass } from '@/lib/ui'

export default function CustomerBrandingForm({
  initialColors,
  initialLink,
  moodboardUrl,
}: {
  initialColors: string[]
  initialLink: string
  moodboardUrl: string | null
}) {
  const [colors, setColors] = useState(['#F2F2F2', '#B5B2A3', '#25241B'].map((fallback, index) => initialColors[index] ?? fallback))
  const [link, setLink] = useState(initialLink)
  const [preview, setPreview] = useState(moodboardUrl)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    const response = await fetch('/api/onboarding/branding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ colors: colors.filter(Boolean), moodboardUrl: link }),
    })
    const body = (await response.json().catch(() => null)) as { error?: string } | null
    setBusy(false)
    if (!response.ok) {
      setError(body?.error ?? 'Branding konnte nicht gespeichert werden.')
      return
    }
    setNotice('Gespeichert.')
  }

  async function upload(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError(null)
    const form = new FormData()
    form.set('file', file)
    const response = await fetch('/api/onboarding/moodboard', { method: 'POST', body: form })
    const body = (await response.json().catch(() => null)) as { error?: string; viewUrl?: string | null } | null
    setBusy(false)
    if (!response.ok) {
      setError(body?.error ?? 'Moodboard konnte nicht hochgeladen werden.')
      return
    }
    setPreview(body?.viewUrl ?? null)
  }

  return (
    <form onSubmit={save} className="mt-8 space-y-4">
      <h2 className="text-base font-medium text-white">Branding (freiwillig)</h2>
      <p className="text-sm text-[var(--muted)]">Bis zu drei Markenfarben und ein Moodboard oder Link.</p>
      <div className="grid grid-cols-3 gap-2">
        {colors.map((color, index) => (
          <label key={index} className="text-xs text-[var(--muted)]">
            Farbe {index + 1}
            <input
              type="color"
              value={color}
              onChange={(e) => setColors((current) => current.map((item, itemIndex) => (itemIndex === index ? e.target.value.toUpperCase() : item)))}
              className="mt-1 h-11 w-full rounded-xl border border-[var(--hairline)] bg-[var(--field)]"
            />
          </label>
        ))}
      </div>
      <label className="block text-sm text-[var(--muted)]">
        Moodboard-Link
        <input className={inputClass} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
      </label>
      <label className="block text-sm text-[var(--muted)]">
        Moodboard-Datei
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          className="mt-2 block w-full text-sm text-white"
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </label>
      {preview ? (
        <a href={preview} target="_blank" rel="noopener noreferrer" className="text-sm text-white underline">
          Moodboard ansehen
        </a>
      ) : null}
      {error && <p className="text-sm text-red-300">{error}</p>}
      {notice && <p className="text-sm text-[var(--muted)]">{notice}</p>}
      <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
        Branding speichern
      </button>
    </form>
  )
}
