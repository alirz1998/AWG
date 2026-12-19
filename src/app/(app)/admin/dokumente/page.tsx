'use client'

import { Suspense, useEffect, useState } from 'react'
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

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [projectId, setProjectId] = useState(searchParams.get('project') ?? '')
  const [docType, setDocType] = useState(DOC_TYPES[0].value)
  const [file, setFile] = useState<File | null>(null)
  const [scannerOpen, setScannerOpen] = useState(false)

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
    setFile(null)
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
      <h1 className="mb-1 mt-4 text-2xl font-light">Dokument hochladen</h1>
      <p className="mb-6 text-sm text-white/70">
        Dokument mit der Kamera scannen (Ecken-Korrektur, Dokument-Filter &
        Mehrseiten-PDF) und einem Projekt zuordnen.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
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
          <label htmlFor="document-file" className="block text-sm font-medium">
            Datei
          </label>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="mt-1 flex w-full items-center truncate rounded-full border-none bg-[var(--field)] px-5 py-3 text-left text-white"
          >
            {file ? file.name : 'Dokument scannen...'}
          </button>
          <label htmlFor="document-file" className="mt-1 block cursor-pointer text-xs text-white/50 underline">
            ...oder Datei manuell auswählen
          </label>
          <input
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
