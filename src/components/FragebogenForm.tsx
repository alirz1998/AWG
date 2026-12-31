'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  QUESTIONNAIRE_QUESTIONS,
  formAnswer,
  missingQuestions,
  parseQuestionnaireAnswer,
  storedAnswerJson,
  type QuestionnaireAnswer,
} from '@/lib/questionnaire'
import { resolveFragebogenAccess } from '@/lib/fragebogen-access'
import {
  customerCanEditQuestionnaire,
  isMissingQuestionnaireSubmissionsTable,
} from '@/lib/questionnaire-status'
import QuestionnaireWizard from '@/components/QuestionnaireWizard'
import QuestionnaireReadonlyView from '@/components/QuestionnaireReadonlyView'

const STAFF_ROLES = new Set(['awg_admin', 'awg_team'])

export default function FragebogenForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const projectParam = searchParams.get('project')

  const [projectId, setProjectId] = useState<string | null>(null)
  const [companyName, setCompanyName] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<string, QuestionnaireAnswer>>({})
  const [loading, setLoading] = useState(true)
  const [preview, setPreview] = useState(false)
  const [staffEditor, setStaffEditor] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    let cancelled = false

    async function loadSubmitted(targetProjectId: string): Promise<boolean> {
      const { data, error } = await supabase
        .from('questionnaire_submissions')
        .select('submitted_at')
        .eq('project_id', targetProjectId)
        .maybeSingle()
      if (error) {
        if (isMissingQuestionnaireSubmissionsTable(error)) return false
        return false
      }
      return Boolean(data?.submitted_at)
    }

    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (cancelled) return
      if (!user) {
        router.push('/login')
        return
      }

      const { data: roles } = await supabase
        .from('user_project_roles')
        .select('role, project_id')
        .eq('user_id', user.id)
      if (cancelled) return

      const isStaff = (roles ?? []).some((role) => typeof role.role === 'string' && STAFF_ROLES.has(role.role))
      setStaffEditor(isStaff)

      let targetProjectId: string | undefined
      let rows: { question_key?: unknown; answer?: unknown }[] | null = null

      if (projectParam) {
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
      setSubmitted(await loadSubmitted(targetProjectId))
      if (cancelled) return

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

  if (submitted && !staffEditor) {
    return (
      <QuestionnaireReadonlyView
        companyName={companyName}
        backHref="/dashboard"
        answers={answers}
      />
    )
  }

  async function handleSave(next: Record<string, QuestionnaireAnswer>, mode: 'draft' | 'final') {
    const supabase = createClient()

    if (!staffEditor) {
      const { data: submission, error: submissionError } = await supabase
        .from('questionnaire_submissions')
        .select('submitted_at')
        .eq('project_id', projectId)
        .maybeSingle()
      if (!submissionError && submission?.submitted_at) {
        return 'Der Fragebogen ist schon abgeschickt und kann nicht mehr geändert werden.'
      }
      if (!customerCanEditQuestionnaire(Boolean(submission?.submitted_at))) {
        return 'Der Fragebogen ist schon abgeschickt und kann nicht mehr geändert werden.'
      }
    }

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

    if (!staffEditor && mode === 'final' && missingQuestions(next).length === 0) {
      const { error: submitError } = await supabase.from('questionnaire_submissions').insert({
        project_id: projectId,
      })
      if (submitError && submitError.code !== '23505') {
        if (isMissingQuestionnaireSubmissionsTable(submitError)) {
          return 'Antworten sind gespeichert. Die Sperre fehlt noch in der Datenbank.'
        }
        return 'Antworten sind gespeichert, der Fragebogen konnte aber nicht abgeschlossen werden.'
      }
      router.push('/dashboard')
      router.refresh()
    }

    return null
  }

  return (
    <QuestionnaireWizard
      key={projectId}
      companyName={companyName}
      backHref={staffEditor && projectParam ? `/admin/projekte/${projectParam}` : '/dashboard'}
      initialAnswers={answers}
      onSave={handleSave}
      finalizeLabel={staffEditor ? 'Speichern' : 'Absenden'}
    />
  )
}
