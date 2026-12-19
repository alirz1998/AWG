'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { isBlogId, type MetricoolBrand } from '@/lib/metricool-model'

type BrandsResponse =
  | { configured: false }
  | {
      configured: true
      brands: MetricoolBrand[]
      error?: string
      refreshLimited?: boolean
    }

export default function MetricoolBrandEditor({
  companyId,
  initialBlogId,
  schemaReady,
}: {
  companyId: string
  initialBlogId: string | null
  schemaReady: boolean
}) {
  const supabase = createClient()
  const [blogId, setBlogId] = useState(initialBlogId ?? '')
  const [saved, setSaved] = useState(initialBlogId)
  const [brands, setBrands] = useState<MetricoolBrand[]>([])
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [loadingBrands, setLoadingBrands] = useState(schemaReady)

  useEffect(() => {
    if (!schemaReady) return
    let cancelled = false

    async function loadBrands() {
      setLoadingBrands(true)
      setLoadError(null)
      try {
        const response = await fetch('/api/admin/metricool/brands')
        if (response.status === 401 || response.status === 403) {
          if (!cancelled) setLoadError('Kein Zugriff auf die Metricool-Marken.')
          return
        }
        const body = (await response.json()) as BrandsResponse
        if (cancelled) return
        if (!body.configured) {
          setConfigured(false)
          setBrands([])
          return
        }
        setConfigured(true)
        setBrands(body.brands)
        if (body.error) setLoadError(body.error)
      } catch {
        if (!cancelled) setLoadError('Die Metricool-Marken konnten nicht geladen werden.')
      } finally {
        if (!cancelled) setLoadingBrands(false)
      }
    }

    void loadBrands()
    return () => {
      cancelled = true
    }
  }, [schemaReady])

  async function reloadBrands() {
    setLoadingBrands(true)
    setLoadError(null)
    try {
      const response = await fetch('/api/admin/metricool/brands?refresh=1')
      const body = (await response.json()) as BrandsResponse
      if (!body.configured) {
        setConfigured(false)
        return
      }
      setConfigured(true)
      setBrands(body.brands)
      if (body.refreshLimited) setLoadError('Die Markenliste wurde gerade erst abgefragt. Bitte kurz warten.')
      else if (body.error) setLoadError(body.error)
    } catch {
      setLoadError('Die Metricool-Marken konnten nicht geladen werden.')
    } finally {
      setLoadingBrands(false)
    }
  }

  async function save(next: string) {
    const trimmed = next.trim()
    if (trimmed && !isBlogId(trimmed)) {
      setSaveError('Die Blog-ID darf nur Buchstaben und Zahlen enthalten (maximal 64 Zeichen).')
      return
    }
    setSaving(true)
    setSaveError(null)
    const { error } = await supabase
      .from('companies')
      .update({ metricool_blog_id: trimmed || null })
      .eq('id', companyId)
    setSaving(false)
    if (error) {
      setSaveError('Die Verknüpfung konnte nicht gespeichert werden. Ist die Migration schon ausgeführt?')
      return
    }
    setSaved(trimmed || null)
    setBlogId(trimmed)
  }

  const known = brands.some((brand) => brand.blogId === blogId)

  return (
    <section className="mb-6 rounded-2xl bg-[var(--card)] p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="font-medium">Metricool</h2>
        <span className="text-xs text-white/60">{saved ? 'Brand verknüpft' : 'Nicht verknüpft'}</span>
      </div>

      {!schemaReady ? (
        <p className="text-sm text-white/70">
          Die Migration <span className="font-medium">migration_metricool.sql</span> ist noch nicht ausgeführt. Danach
          kannst du hier die Brand verknüpfen.
        </p>
      ) : (
        <div className="space-y-3">
          {configured === false ? (
            <p className="text-sm text-white/70">
              Ohne API-Token gibt es keine Markenliste. Trag die blogId manuell ein. Token und User-ID bleiben
              serverseitig (METRICOOL_API_TOKEN, METRICOOL_USER_ID).
            </p>
          ) : null}

          {configured ? (
            <label className="block text-sm">
              <span className="mb-1 block text-white/60">Metricool-Brand</span>
              <select
                value={known ? blogId : ''}
                onChange={(event) => {
                  if (event.target.value) setBlogId(event.target.value)
                }}
                className="w-full rounded-full border-none bg-[var(--field)] px-4 py-2 text-sm text-white"
              >
                <option value="">{loadingBrands ? 'Marken werden geladen…' : 'Brand wählen'}</option>
                {brands.map((brand) => (
                  <option key={brand.blogId} value={brand.blogId}>
                    {brand.name} ({brand.blogId})
                    {brand.networks.length > 0 ? ` · ${brand.networks.join(', ')}` : ''}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="block text-sm">
            <span className="mb-1 block text-white/60">
              {configured ? 'Blog-ID (Fallback)' : 'Blog-ID'}
            </span>
            <input
              type="text"
              value={blogId}
              onChange={(event) => setBlogId(event.target.value)}
              placeholder="z. B. 1234567"
              maxLength={64}
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-full border-none bg-[var(--field)] px-4 py-2 text-sm text-white placeholder:text-white/40"
            />
          </label>

          {loadError ? <p className="text-sm text-[var(--awg-muted-strong)]">{loadError}</p> : null}
          {saveError ? <p className="text-sm text-red-300">{saveError}</p> : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void save(blogId)}
              disabled={saving}
              className="rounded-full bg-[var(--field)] px-3 py-2 text-sm font-medium text-white transition active:scale-95 disabled:opacity-50"
            >
              {saving ? 'Speichert…' : 'Speichern'}
            </button>
            {saved ? (
              <button
                type="button"
                onClick={() => void save('')}
                disabled={saving}
                className="text-sm text-white/60 underline"
              >
                Verknüpfung entfernen
              </button>
            ) : null}
            {configured ? (
              <button
                type="button"
                onClick={() => void reloadBrands()}
                disabled={loadingBrands}
                className="text-sm text-white/60 underline"
              >
                Marken neu laden
              </button>
            ) : null}
            <Link href={`/content-kalender?companyId=${companyId}`} className="text-sm text-white/60 underline">
              Kalender ansehen
            </Link>
          </div>
        </div>
      )}
    </section>
  )
}
