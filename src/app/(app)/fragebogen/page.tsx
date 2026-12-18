import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import FragebogenForm from '@/components/FragebogenForm'
import { getDemoOverview } from '@/lib/demo-customer'
import { getQuestionnaireAnswers } from '@/lib/project-overview'
import { getActiveViewAs } from '@/lib/view-as-server'

function Loading() {
  return (
    <div className="mx-auto max-w-2xl p-8">
      <p className="text-sm text-white/60">Lädt...</p>
    </div>
  )
}

export default async function FragebogenPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { project: projectParam } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const viewAs = await getActiveViewAs(supabase)
  if (viewAs) {
    const project = projectParam
      ? viewAs.projects.find((item) => item.id === projectParam) ?? viewAs.projects[0]
      : viewAs.projects[0]

    if (!project) {
      return (
        <div className="mx-auto max-w-2xl p-8">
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

    return (
      <Suspense fallback={<Loading />}>
        <FragebogenForm
          lockedPreview={{
            projectId: project.id,
            companyName: viewAs.companyName,
            initialAnswers,
            backHref: `/projekt/${project.id}`,
          }}
        />
      </Suspense>
    )
  }

  return (
    <Suspense fallback={<Loading />}>
      <FragebogenForm />
    </Suspense>
  )
}
