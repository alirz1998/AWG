'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { SERVICE_LABELS } from '@/lib/labels'
import { hasDeadlines } from '@/lib/project-features'

type ProjectOption = {
  id: string
  service_type: string
  companies: { name: string } | { name: string }[]
}

function DeadlinesForm() {
  const supabase = createClient()
  const searchParams = useSearchParams()

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [projectId, setProjectId] = useState(searchParams.get('project') ?? '')
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')

  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    supabase
      .from('projects')
      .select('id, service_type, companies(name)')
      .then(({ data }) => setProjects(((data as ProjectOption[]) ?? []).filter((p) => hasDeadlines(p.service_type))))
  }, [supabase])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)

    const { error: insertError } = await supabase.from('deadlines').insert({
      project_id: projectId,
      title,
      due_date: dueDate,
    })

    setLoading(false)

    if (insertError) {
      setError('Deadline konnte nicht gespeichert werden.')
      return
    }

    setSuccess(true)
    setTitle('')
    setDueDate('')
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <Link href="/dashboard" className="text-sm text-white/60 underline">
        ← Zurück zum Dashboard
      </Link>
      <div className="mb-6 mt-4 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-light">Deadlines</h1>
        <a href="#deadline-form" className="inline-flex min-h-11 items-center rounded-full bg-[var(--cta)] px-4 text-sm font-medium text-[var(--cta-text)]">
          + Neu
        </a>
      </div>

      <form id="deadline-form" onSubmit={handleSubmit} className="space-y-4">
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
              const companyName = Array.isArray(p.companies) ? p.companies[0]?.name : p.companies?.name
              return (
                <option key={p.id} value={p.id}>
                  {companyName} — {SERVICE_LABELS[p.service_type] ?? p.service_type}
                </option>
              )
            })}
          </select>
          {projects.length === 0 && (
            <p className="mt-1 text-xs text-white/50">
              Keine Projekte mit Deadlines (Webdesign, Druckprodukte, Grafikdesign) gefunden.
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium">Titel</label>
          <input
            type="text"
            required
            placeholder="z. B. Launch-Termin, Drucktermin"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-white placeholder:text-white/40"
          />
        </div>

        <div>
          <label className="block text-sm font-medium">Datum</label>
          <input
            type="date"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="mt-1 w-full min-w-0 rounded-full border-none bg-[var(--field)] px-5 py-3 text-sm text-white placeholder:text-white/40"
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}
        {success && <p className="text-sm text-green-400">Gespeichert!</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[var(--cta)] px-4 py-3 font-medium text-[var(--cta-text)] transition active:scale-95 disabled:opacity-50 disabled:active:scale-100"
        >
          {loading ? 'Wird gespeichert...' : 'Speichern'}
        </button>
      </form>
    </div>
  )
}

export default function AdminDeadlinesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg p-8">
          <p className="text-sm text-white/60">Lädt...</p>
        </div>
      }
    >
      <DeadlinesForm />
    </Suspense>
  )
}
