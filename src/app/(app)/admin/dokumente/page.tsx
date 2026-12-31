'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import DocumentScanner from '@/components/DocumentScanner'

type ProjectOption = {
  id: string
  service_type: string
  companies: { name: string } | { name: string }[]
}

const DOC_TYPES = [
  { value: 'angebot', label: 'Angebot' },
  { value: 'vertrag', label: 'Vertrag' },
  { value: 'rechnung', label: 'Rechnung' },
  { value: 'dokument', label: 'Sonstiges Dokument' },
]

function DokumenteForm() {
  const supabase = createClient()
  const searchParams = useSearchParams()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [projectId, setProjectId] = useState(searchParams.get('project') ?? '')
  const [docType, setDocType] = useState(DOC_TYPES[0].value)
  const [file, setFile] = useState<File | null>(null)
  const [scannerOpen, setScannerOpen] = useState(false)

  function clearSelectedFile() {
    setFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    supabase
      .from('projects')
      .select('id, service_type, companies(name)')
      .then(({ data }) => setProjects((data as ProjectOption[]) ?? []))
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!file) return

    setLoading(true)
    setError(null)
    setSuccess(false)

    // Dateipfad beginnt mit der Projekt-ID, damit Storage-Policies
    // pro Projekt entscheiden können, wer die Datei sehen darf.
    const path = `${projectId}/${Date.now()}-${file.name}`

    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(path, file)

    if (uploadError) {
      setLoading(false)
      setError('Datei konnte nicht hochgeladen werden.')
      return
    }

    const { error: insertError } = await supabase.from('documents').insert({
      project_id: projectId,
      doc_type: docType,
      file_url: path,
    })

    setLoading(false)

    if (insertError) {
      setError('Datei wurde hochgeladen, aber der Eintrag konnte nicht gespeichert werden.')
      return
    }

    setSuccess(true)
    clearSelectedFile()
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      {scannerOpen && (
        <DocumentScanner
          filePrefix="dokument"
          onCapture={(capturedFile) => {
            setFile(capturedFile)
            setScannerOpen(false)
          }}
          onCancel={() => setScannerOpen(false)}
        />
      )}

      <Link href="/dashboard" className="text-sm text-white/60 underline">
        ← Zurück zum Dashboard
      </Link>
      <div className="mb-6 mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-light" data-tour="dokumente">Dokumente</h1>
          <p className="mt-2 text-sm text-white/70">
            Dokument scannen oder als PDF hochladen und einem Projekt zuordnen.
          </p>
        </div>
        <a href="#dokument-form" className="inline-flex min-h-11 items-center rounded-full bg-[var(--cta)] px-4 text-sm font-medium text-[var(--cta-text)]">
          + Neu
        </a>
      </div>

      <form id="dokument-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium">Projekt</label>
          <select
            required
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="mt-1 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
          >
            <option value="">Bitte wählen...</option>
            {projects.map((p) => {
              const companyName = Array.isArray(p.companies)
                ? p.companies[0]?.name
                : p.companies?.name
              return (
                <option key={p.id} value={p.id}>
                  {companyName} — {p.service_type}
                </option>
              )
            })}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium">Art des Dokuments</label>
          <select
            required
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="mt-1 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
          >
            {DOC_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <p className="block text-sm font-medium">Datei</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="min-h-12 min-w-[9.5rem] flex-1 rounded-full bg-[var(--cta)] px-4 py-3 text-sm font-medium text-[var(--cta-text)] transition active:scale-95"
            >
              Scannen
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-12 min-w-[9.5rem] flex-1 rounded-full border border-[var(--hairline)] bg-[var(--field)] px-4 py-3 text-sm font-medium text-white transition active:scale-95"
            >
              PDF / Datei
            </button>
          </div>
          <p className="mt-2 text-xs text-white/55">
            Schnell mit der Kamera scannen oder PDF aus iPhone Dateien hochladen.
          </p>
          {file && (
            <div className="mt-2 flex items-center gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3">
              <p className="min-w-0 flex-1 truncate text-sm text-white">{file.name}</p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="shrink-0 text-xs text-white/70 underline"
              >
                Ändern
              </button>
              <button
                type="button"
                onClick={clearSelectedFile}
                className="shrink-0 text-xs text-white/70 underline"
              >
                Entfernen
              </button>
            </div>
          )}
          <input
            ref={fileInputRef}
            id="document-file"
            type="file"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}
        {success && <p className="text-sm text-green-400">Hochgeladen!</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[var(--cta)] px-4 py-3 font-medium text-[var(--cta-text)] transition active:scale-95 disabled:opacity-50 disabled:active:scale-100"
        >
          {loading ? 'Wird hochgeladen...' : 'Hochladen'}
        </button>
      </form>
    </div>
  )
}

export default function AdminDokumentePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg p-8">
          <p className="text-sm text-white/60">Lädt...</p>
        </div>
      }
    >
      <DokumenteForm />
    </Suspense>
  )
}
