import { redirect } from 'next/navigation'
import Link from 'next/link'
import ProjectDataSections from '@/components/ProjectDataSections'
import { loadPortalProject, loadProjectContent, portalCan } from '@/lib/customer-portal'
import { SERVICE_LABELS } from '@/lib/labels'
import { loadQuestionnaireSubmitted } from '@/lib/questionnaire-status-server'

export default async function ProjektPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { project: projectParam } = await searchParams
  const loaded = await loadPortalProject(projectParam)
  if (!loaded.ok) {
    redirect('redirectTo' in loaded ? loaded.redirectTo : '/dashboard')
  }

  const { project, projects } = loaded.portal
  const content = await loadProjectContent(loaded.portal)
  const questionnaireSubmitted = loaded.portal.preview?.mode === 'demo'
    ? false
    : await loadQuestionnaireSubmitted(loaded.portal.supabase, project.id)

  return (
    <div className="mx-auto max-w-2xl p-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-white/70">{project.companyName}</p>
          <h1 className="text-2xl font-light" data-tour="projekte">Projektübersicht</h1>
          <p className="text-sm text-white/60">{SERVICE_LABELS[project.service_type] ?? project.service_type}</p>
        </div>
        <Link
          href={`/dashboard?project=${project.id}`}
          className="shrink-0 rounded-full border border-white/30 px-3 py-1.5 text-sm font-medium"
        >
          Zurück
        </Link>
      </div>

      <Link href={`/projekt/${project.id}`} className="mb-6 inline-block text-sm text-white/70 underline">
        Detailansicht mit Meilensteinen
      </Link>

      {projects.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {projects.map((item) => {
            const isActive = item.id === project.id
            return (
              <Link
                key={item.id}
                href={`/projekt?project=${item.id}`}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium transition active:scale-95 ${
                  isActive ? 'border-white bg-[var(--field)]' : 'border-white/30'
                }`}
              >
                {SERVICE_LABELS[item.service_type] ?? item.service_type}
              </Link>
            )
          })}
        </div>
      )}

      {portalCan(loaded.portal, 'brandKit.read') ? (
        <Link href={`/projekt/brand-kit?project=${project.id}`} className="mb-6 inline-block text-sm text-white/70 underline">
          Brand-Kit öffnen
        </Link>
      ) : null}

      <ProjectDataSections
        projectId={project.id}
        serviceType={project.service_type}
        credentials={content.credentials}
        documents={content.documents}
        questionnaireAnswers={content.questionnaireAnswers}
        links={content.links}
        deadlines={content.deadlines}
        calendarEntries={content.calendarEntries}
        meetings={content.meetings}
        showCredentials={portalCan(loaded.portal, 'credentials')}
        showQuestionnaire={portalCan(loaded.portal, 'questionnaire')}
        questionnaireSubmitted={questionnaireSubmitted}
        showLinks={portalCan(loaded.portal, 'links')}
        showDeadlinesSection={portalCan(loaded.portal, 'deadlines')}
        showCalendarSection={portalCan(loaded.portal, 'calendar')}
        showMeetings={portalCan(loaded.portal, 'meetings')}
      />
    </div>
  )
}
