'use client'

import { useState } from 'react'
import type { BrandKitAsset, BrandKitRecord } from '@/lib/brand-kit'
import { btnPrimary, btnSecondary } from '@/lib/ui'

const KIND_LABELS: Record<string, string> = {
  logo: 'Logo',
  photo: 'Foto',
  template: 'Vorlage',
  other: 'Datei',
}

const FALLBACK_HEX = '#F2F2F2'

function normalizeBrandHex(value: string): string | null {
  const trimmed = value.trim()
  const match = trimmed.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/)
  if (!match) return null
  const raw = match[1]
  const expanded =
    raw.length === 3 ? `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}` : raw
  return `#${expanded.toUpperCase()}`
}

function colorInputValue(value: string): string {
  return normalizeBrandHex(value) ?? FALLBACK_HEX
}

export default function BrandKitPanel({
  companyId,
  kit,
  assets,
  editable,
}: {
  companyId: string
  kit: BrandKitRecord
  assets: BrandKitAsset[]
  editable: boolean
}) {
  const [copied, setCopied] = useState<string | null>(null)
  const [colors, setColors] = useState(kit.colors)
  const [primaryFont, setPrimaryFont] = useState(kit.primary_font ?? '')
  const [secondaryFont, setSecondaryFont] = useState(kit.secondary_font ?? '')
  const [fontNotes, setFontNotes] = useState(kit.font_notes ?? '')
  const [guidelines, setGuidelines] = useState(kit.guidelines ?? '')
  const [colorName, setColorName] = useState('')
  const [colorHex, setColorHex] = useState('#F2F2F2')
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState('logo')
  const [file, setFile] = useState<File | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function copyHex(hex: string) {
    await navigator.clipboard.writeText(hex)
    setCopied(hex)
    setTimeout(() => setCopied((current) => (current === hex ? null : current)), 1500)
  }

  async function saveKit() {
    setSaving(true)
    setError(null)
    setNotice(null)
    const response = await fetch('/api/admin/brand-kit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyId,
        colors,
        primaryFont,
        secondaryFont,
        fontNotes,
        guidelines,
      }),
    })
    const payload = (await response.json().catch(() => null)) as { error?: string } | null
    setSaving(false)
    if (!response.ok) {
      setError(payload?.error ?? 'Brand-Kit konnte nicht gespeichert werden.')
      return
    }
    setNotice('Brand-Kit gespeichert.')
  }

  async function uploadAsset(event: React.FormEvent) {
    event.preventDefault()
    if (!file) return
    setSaving(true)
    setError(null)
    const form = new FormData()
    form.set('companyId', companyId)
    form.set('title', title || file.name)
    form.set('kind', kind)
    form.set('file', file)
    const response = await fetch('/api/admin/brand-kit/assets', { method: 'POST', body: form })
    const payload = (await response.json().catch(() => null)) as { error?: string } | null
    setSaving(false)
    if (!response.ok) {
      setError(payload?.error ?? 'Datei konnte nicht hochgeladen werden.')
      return
    }
    window.location.reload()
  }

  async function deleteAsset(id: string) {
    setSaving(true)
    setError(null)
    const response = await fetch('/api/admin/brand-kit/assets', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    setSaving(false)
    if (!response.ok) {
      setError('Datei konnte nicht gelöscht werden.')
      return
    }
    window.location.reload()
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4 sm:p-5">
        <h2 className="font-medium text-white">Farben</h2>
        {colors.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--muted)]">Noch keine Markenfarben hinterlegt.</p>
        ) : (
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {colors.map((color, index) => (
              <li key={`${color.name}-${color.hex}-${index}`} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => copyHex(color.hex)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--card-alt)] p-3 text-left"
                >
                  <span
                    className="h-10 w-10 shrink-0 rounded-full border border-[var(--hairline)]"
                    style={{ background: colorInputValue(color.hex) }}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-white">{color.name}</span>
                    <span className="block text-xs text-[var(--muted)]">{copied === color.hex ? 'Kopiert' : color.hex}</span>
                  </span>
                </button>
                {editable ? (
                  <button
                    type="button"
                    aria-label={`${color.name} entfernen`}
                    onClick={() => setColors((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--hairline)] text-sm text-[var(--muted)] transition hover:text-white active:scale-95"
                  >
                    ✕
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {editable ? (
          <div className="mt-4 space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={colorName}
                onChange={(event) => setColorName(event.target.value)}
                placeholder="Name, z. B. Oliv"
                className="min-h-11 flex-1 rounded-full bg-[var(--field)] px-4 text-sm text-white"
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colorInputValue(colorHex)}
                  onChange={(event) => setColorHex(event.target.value.toUpperCase())}
                  aria-label="Farbe wählen"
                  className="h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-full border border-[var(--hairline)] bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0"
                />
                <input
                  value={colorHex}
                  onChange={(event) => setColorHex(event.target.value)}
                  aria-label="Hex-Wert"
                  spellCheck={false}
                  className="min-h-11 w-28 rounded-full bg-[var(--field)] px-3 text-sm text-white"
                />
              </div>
            </div>
            <button
              type="button"
              className={btnSecondary}
              onClick={() => {
                const hex = normalizeBrandHex(colorHex)
                if (!colorName.trim()) return
                if (!hex) {
                  setError('Bitte einen gültigen Hex-Wert eingeben.')
                  return
                }
                setError(null)
                setColors((current) => [...current, { name: colorName.trim(), hex }])
                setColorName('')
                setColorHex(hex)
              }}
            >
              Farbe hinzufügen
            </button>
          </div>
        ) : null}
      </section>

      <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4 sm:p-5">
        <h2 className="font-medium text-white">Schriften</h2>
        {editable ? (
          <div className="mt-3 space-y-3">
            <input
              value={primaryFont}
              onChange={(event) => setPrimaryFont(event.target.value)}
              placeholder="Primäre Schrift"
              className="min-h-11 w-full rounded-full bg-[var(--field)] px-4 text-sm text-white"
            />
            <input
              value={secondaryFont}
              onChange={(event) => setSecondaryFont(event.target.value)}
              placeholder="Sekundäre Schrift"
              className="min-h-11 w-full rounded-full bg-[var(--field)] px-4 text-sm text-white"
            />
            <textarea
              value={fontNotes}
              onChange={(event) => setFontNotes(event.target.value)}
              placeholder="Hinweise zu den Schriften"
              rows={3}
              className="w-full rounded-3xl bg-[var(--field)] px-4 py-3 text-sm text-white"
            />
          </div>
        ) : (
          <div className="mt-2 space-y-1 text-sm text-[var(--muted)]">
            <p>Primär: {kit.primary_font || 'Noch nicht hinterlegt'}</p>
            <p>Sekundär: {kit.secondary_font || 'Noch nicht hinterlegt'}</p>
            {kit.font_notes ? <p>{kit.font_notes}</p> : null}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4 sm:p-5">
        <h2 className="font-medium text-white">Guidelines</h2>
        {editable ? (
          <textarea
            value={guidelines}
            onChange={(event) => setGuidelines(event.target.value)}
            rows={5}
            placeholder="Kurze Markenregeln"
            className="mt-3 w-full rounded-3xl bg-[var(--field)] px-4 py-3 text-sm text-white"
          />
        ) : (
          <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--muted)]">
            {kit.guidelines || 'Noch keine Guidelines hinterlegt.'}
          </p>
        )}
      </section>

      {editable ? (
        <button type="button" onClick={saveKit} disabled={saving} className={`${btnPrimary} w-full`}>
          {saving ? 'Speichert...' : 'Brand-Kit speichern'}
        </button>
      ) : null}

      <section className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4 sm:p-5">
        <h2 className="font-medium text-white">Mediathek</h2>
        {assets.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--muted)]">Noch keine Logos, Fotos oder Vorlagen hinterlegt.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {assets.map((asset) => (
              <li key={asset.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--hairline)] p-3 text-sm">
                <span>
                  <span className="block font-medium text-white">{asset.title}</span>
                  <span className="block text-xs text-[var(--muted)]">{KIND_LABELS[asset.kind] ?? asset.kind}</span>
                </span>
                <span className="flex shrink-0 gap-2">
                  {asset.downloadUrl ? (
                    <a href={asset.downloadUrl} className="rounded-full border border-white/30 px-3 py-1.5 text-sm">
                      Laden
                    </a>
                  ) : null}
                  {editable ? (
                    <button type="button" onClick={() => deleteAsset(asset.id)} className="text-xs text-red-300 underline">
                      Löschen
                    </button>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
        {editable ? (
          <form onSubmit={uploadAsset} className="mt-4 space-y-3">
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Bezeichnung"
              className="min-h-11 w-full rounded-full bg-[var(--field)] px-4 text-sm text-white"
            />
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value)}
              className="min-h-11 w-full rounded-full bg-[var(--field)] px-4 text-sm text-white"
            >
              <option value="logo">Logo</option>
              <option value="photo">Foto</option>
              <option value="template">Vorlage</option>
              <option value="other">Sonstiges</option>
            </select>
            <input
              type="file"
              accept="image/png,image/svg+xml,image/jpeg,application/pdf"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="block w-full text-sm text-[var(--muted)]"
            />
            <button type="submit" disabled={saving || !file} className={`${btnPrimary} w-full`}>
              Datei hochladen
            </button>
          </form>
        ) : null}
      </section>

      {notice ? <p className="text-sm text-green-300">{notice}</p> : null}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </div>
  )
}
