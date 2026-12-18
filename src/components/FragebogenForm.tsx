'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  QUESTIONNAIRE_QUESTIONS,
  formAnswer,
  parseQuestionnaireAnswer,
  storedAnswerJson,
  type QuestionnaireAnswer,
} from '@/lib/questionnaire'
import { resolveFragebogenAccess } from '@/lib/fragebogen-access'
import QuestionnaireWizard from '@/components/QuestionnaireWizard'

export default function FragebogenForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const projectParam = searchParams.get('project')

  const [projectId, setProjectId] = useState<string | null>(null)
  const [companyName, setCompanyName] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<string, QuestionnaireAnswer>>({})
  const [loading, setLoading] = useState(true)
  const [preview, setPreview] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    let cancelled = false

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (cancelled) return
      if (!user) {
        router.push('/login')
        return
      }

      let targetProjectId: string | undefined

      let rows: { question_key?: unknown; answer?: unknown }[] | null = null

      if (projectParam) {
        // AWG-Staff bearbeitet die Zielgruppenanalyse für ein bestimmtes
        // Kundenprojekt (Zugriff wird über RLS geprüft, nicht hier).
        targetProjectId = projectParam

        const [{ data: project }, { data: answerRows }] = await Promise.all([
          supabase.from('projects').select('companies(name)').eq('id', projectParam).single(),
          supabase.from('questionnaire_responses').select('question_key, answer').eq('project_id', projectParam),
        ])

        if (cancelled) return
        const company = project?.companies as unknown as { name: string } | { name: string }[] | undefined
        setCompanyName(Array.isArray(company) ? company[0]?.name ?? null : company?.name ?? null)
        rows = answerRows
      } else {
        // Eigene Rollen. Staff sieht per RLS sonst alle Zuordnungen; ohne
        // user_id würde ein fremdes Kundenprojekt als eigenes gelten.
        const { data: roles } = await supabase
          .from('user_project_roles')
          .select('role, project_id')
          .eq('user_id', user.id)

        if (cancelled) return
        const access = resolveFragebogenAccess(roles, null)
        if (access.mode === 'preview') {
          setPreview(true)
          setLoading(false)
          return
        }
        if (access.mode === 'unassigned') {
          setPreview(false)
          setLoading(false)
          return
        }
        targetProjectId = access.projectId
        const { data: answerRows } = await supabase
          .from('questionnaire_responses')
          .select('question_key, answer')
          .eq('project_id', targetProjectId)
        if (cancelled) return
        rows = answerRows
      }

      if (!targetProjectId) {
        setLoading(false)
        return
      }
      setPreview(false)
      setProjectId(targetProjectId)

      const initial: Record<string, QuestionnaireAnswer> = {}
      for (const row of rows ?? []) {
        if (typeof row.question_key !== 'string') continue
        initial[row.question_key] = formAnswer(parseQuestionnaireAnswer(row.answer))
      }
      setAnswers(initial)
      setLoading(false)
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [projectParam, router])

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-8">
        <p className="text-sm text-white/60">Lädt...</p>
      </div>
    )
  }

  if (preview) {
    return (
      <QuestionnaireWizard
        preview
        companyName={null}
        backHref="/dashboard"
        initialAnswers={{}}
        onSave={async () => null}
      />
    )
  }

  if (!projectId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-8">
        <p className="text-sm text-white/70">Dein Konto ist noch keinem Projekt zugewiesen.</p>
      </div>
    )
  }

  async function handleSave(next: Record<string, QuestionnaireAnswer>) {
    const supabase = createClient()
    const rows = QUESTIONNAIRE_QUESTIONS.map((question) => ({
      project_id: projectId,
      section: question.section,
      question_key: question.key,
      answer: storedAnswerJson(question, next[question.key]),
      updated_at: new Date().toISOString(),
    }))

    const { error } = await supabase
      .from('questionnaire_responses')
      .upsert(rows, { onConflict: 'project_id,question_key' })

    if (error) return 'Antworten konnten nicht gespeichert werden.'
    return null
  }

  return (
    <QuestionnaireWizard
      key={projectId}
      companyName={companyName}
      backHref={projectParam ? `/admin/projekte/${projectParam}` : '/dashboard'}
      initialAnswers={answers}
      onSave={handleSave}
    />
  )
}
