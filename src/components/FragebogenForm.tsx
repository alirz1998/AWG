'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { QUESTIONNAIRE_QUESTIONS, type QuestionnaireAnswer } from '@/lib/questionnaire'

export type LockedQuestionnaire = {
  projectId: string
  companyName: string | null
  initialAnswers: Record<string, QuestionnaireAnswer>
  backHref: string
}

export default function FragebogenForm({ lockedPreview = null }: { lockedPreview?: LockedQuestionnaire | null }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const projectParam = searchParams.get('project')
  const isLocked = lockedPreview !== null

  const [projectId, setProjectId] = useState<string | null>(lockedPreview?.projectId ?? null)
  const [companyName, setCompanyName] = useState<string | null>(lockedPreview?.companyName ?? null)
  const [answers, setAnswers] = useState<Record<string, QuestionnaireAnswer>>(lockedPreview?.initialAnswers ?? {})
  const [loading, setLoading] = useState(!lockedPreview)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (isLocked) return
    const supabase = createClient()

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }

      let targetProjectId: string | undefined

      if (projectParam) {
        targetProjectId = projectParam

        const { data: project } = await supabase.from('projects').select('companies(name)').eq('id', projectParam).single()

        const company = project?.companies as unknown as { name: string } | { name: string }[] | undefined
        setCompanyName(Array.isArray(company) ? company[0]?.name ?? null : company?.name ?? null)
      } else {
        const { data: roles } = await supabase
          .from('user_project_roles')
          .select('project_id')
          .not('project_id', 'is', null)
          .limit(1)

        targetProjectId = roles?.[0]?.project_id as string | undefined
      }

      if (!targetProjectId) {
        setLoading(false)
        return
      }
      setProjectId(targetProjectId)

      const { data: rows } = await supabase
        .from('questionnaire_responses')
        .select('question_key, answer')
        .eq('project_id', targetProjectId)

      const initial: Record<string, QuestionnaireAnswer> = {}
      for (const row of rows ?? []) {
        try {
          initial[row.question_key] = JSON.parse(row.answer ?? '{}')
        } catch {
          initial[row.question_key] = { choice: '', zusatz: '' }
        }
      }
      setAnswers(initial)
      setLoading(false)
    }
    load()
  }, [isLocked, projectParam, router])

  function setChoice(key: string, choice: string) {
    setAnswers((prev) => ({ ...prev, [key]: { choice, zusatz: prev[key]?.zusatz ?? '' } }))
    setSuccess(null)
  }

  function setZusatz(key: string, zusatz: string) {
    setAnswers((prev) => ({ ...prev, [key]: { choice: prev[key]?.choice ?? '', zusatz } }))
    setSuccess(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!projectId) return

    setError(null)
    setSuccess(null)

    if (lockedPreview) {
      setSuccess('In der Vorschau übernommen. Es wurde nichts in der Datenbank gespeichert.')
      return
    }

    const supabase = createClient()
    setSaving(true)

    const rows = QUESTIONNAIRE_QUESTIONS.map((q) => ({
      project_id: projectId,
      section: q.section,
      question_key: q.key,
      answer: JSON.stringify(answers[q.key] ?? { choice: '', zusatz: '' }),
      updated_at: new Date().toISOString(),
    }))

    const { error: upsertError } = await supabase.from('questionnaire_responses').upsert(rows, {
      onConflict: 'project_id,question_key',
    })

    setSaving(false)

    if (upsertError) {
      setError('Antworten konnten nicht gespeichert werden.')
      return
    }

    setSuccess('Gespeichert!')
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <p className="text-sm text-white/60">Lädt...</p>
      </div>
    )
  }

  if (!projectId) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <p className="text-sm text-white/70">Dein Konto ist noch keinem Projekt zugewiesen.</p>
      </div>
    )
  }

  const questionsBySection = QUESTIONNAIRE_QUESTIONS.reduce<Record<string, typeof QUESTIONNAIRE_QUESTIONS>>(
    (acc, q) => {
      ;(acc[q.sectionLabel] ??= []).push(q)
      return acc
    },
    {}
  )

  const backHref = lockedPreview ? lockedPreview.backHref : projectParam ? `/admin/projekte/${projectParam}` : '/dashboard'

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-8">
      <Link href={backHref} className="text-sm text-white/60 underline">
        ← Zurück
      </Link>
      {companyName && <p className="mt-4 text-sm text-white/70">{companyName}</p>}
      <h1 className="mb-2 mt-1 text-2xl font-light">Zielgruppenanalyse</h1>
      {lockedPreview && (
        <p className="mb-6 text-sm text-white/70">
          Du kannst den Fragebogen durchklicken. In der Kunden-Ansicht werden Antworten nicht gespeichert.
        </p>
      )}
      {!lockedPreview && <div className="mb-6" />}

      <form onSubmit={handleSubmit} className="space-y-8">
        {Object.entries(questionsBySection).map(([sectionLabel, questions]) => (
          <div key={sectionLabel}>
            <h2 className="mb-3 font-medium">{sectionLabel}</h2>
            <div className="space-y-4">
              {questions.map((q) => (
                <div key={q.key} className="rounded-2xl bg-[var(--card)] p-5">
                  <p className="mb-2 text-sm font-medium">{q.label}</p>
                  <select
                    value={answers[q.key]?.choice ?? ''}
                    onChange={(e) => setChoice(q.key, e.target.value)}
                    className="min-h-11 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-sm text-white placeholder:text-white/40"
                  >
                    <option value="">Bitte wählen...</option>
                    {q.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Ergänzung (optional)"
                    value={answers[q.key]?.zusatz ?? ''}
                    onChange={(e) => setZusatz(q.key, e.target.value)}
                    className="mt-3 min-h-11 w-full rounded-full border-none bg-[var(--field)] px-5 py-3 text-sm text-white placeholder:text-white/40"
                  />
                </div>
              ))}
            </div>
          </div>
        ))}

        {error && <p className="text-sm text-red-400">{error}</p>}
        {success && <p className="text-sm text-green-400">{success}</p>}

        <button
          type="submit"
          disabled={saving}
          className="min-h-11 w-full rounded-full bg-[var(--field)] px-4 py-3 font-medium text-white transition active:scale-95 active:brightness-90 disabled:opacity-50 disabled:active:scale-100"
        >
          {saving ? 'Wird gespeichert...' : lockedPreview ? 'Vorschau übernehmen' : 'Speichern'}
        </button>
      </form>
    </div>
  )
}
