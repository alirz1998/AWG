import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import FragebogenForm from '@/components/FragebogenForm'
import PreviewQuestionnaire from '@/components/PreviewQuestionnaire'
import QuestionnaireReadonlyView from '@/components/QuestionnaireReadonlyView'
import { createClient } from '@/lib/supabase/server'
import { getAuthUser } from '@/lib/auth-session'
import { getDemoOverview } from '@/lib/demo-customer'
import { getQuestionnaireAnswers } from '@/lib/project-overview'
import { getActiveViewAs } from '@/lib/view-as-server'
import { getCallerAccess } from '@/lib/permissions-server'
import { rolesHaveCapability } from '@/lib/permissions'
import { loadQuestionnaireSubmitted } from '@/lib/questionnaire-status-server'
import { PortalSkeleton } from '@/components/PortalSkeleton'

function FragebogenFallback() {
  return <PortalSkeleton cards={3} />
}

export default async function FragebogenPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { project: projectParam } = await searchParams
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const access = await getCallerAccess()
  if (access && !access.viewAsActive && !access.staffRole && !rolesHaveCapability(access.roles, 'questionnaire')) {
    redirect('/dashboard')
  }

  const viewAs = await getActiveViewAs(supabase)
  if (!viewAs) {
    return (
      <Suspense fallback={<FragebogenFallback />}>
        <FragebogenForm />
      </Suspense>
    )
  }

  const project = projectParam
    ? viewAs.projects.find((item) => item.id === projectParam) ?? viewAs.projects[0]
    : viewAs.projects[0]

  if (!project) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-8">
        <p className="text-sm text-white/70">
          {viewAs.companyName} hat noch kein Projekt. Der Fragebogen ist erst verfügbar, wenn ein Projekt angelegt ist.
        </p>
      </div>
    )
  }

  const initialAnswers =
    viewAs.mode === 'demo'
      ? getDemoOverview(project.id).questionnaireAnswers
      : await getQuestionnaireAnswers(supabase, project.id)

  const submitted =
    viewAs.mode === 'demo' ? false : await loadQuestionnaireSubmitted(supabase, project.id)

  if (submitted) {
    return (
      <QuestionnaireReadonlyView
        companyName={viewAs.companyName}
        backHref={`/dashboard?project=${project.id}`}
        answers={initialAnswers}
      />
    )
  }

  return (
    <PreviewQuestionnaire
      companyName={viewAs.companyName}
      backHref={`/dashboard?project=${project.id}`}
      initialAnswers={initialAnswers}
    />
  )
}
