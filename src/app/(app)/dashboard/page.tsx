import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import DashboardCard from '@/components/DashboardCard'
import { SERVICE_LABELS, PROJECT_STATUS_LABELS, DOC_TYPE_LABELS } from '@/lib/labels'
import { QUESTIONNAIRE_QUESTIONS, countAnsweredFromRows } from '@/lib/questionnaire'
import { hasDeadlines, hasCalendar } from '@/lib/project-features'
import { getUpcomingEvents, countEventsWithinDays } from '@/lib/calendar-overview'
import { getDemoSnapshot } from '@/lib/demo-customer'
import { getActiveViewAs } from '@/lib/view-as-server'
import { userCanAccessContentKalender } from '@/lib/content-kalender-access-server'
import { getAuthUser, getUserProjectRoles } from '@/lib/auth-session'
import { halloGreeting } from '@/lib/greeting'
import { btnPrimary } from '@/lib/ui'
import UpcomingSummary, { type UpcomingItem } from '@/components/UpcomingSummary'
import EmptyState from '@/components/EmptyState'
import QuickAction from '@/components/QuickAction'
import { primaryCustomerRole, primaryStaffRole, roleHasCapability } from '@/lib/permissions'
import SetupChecklist from '@/components/SetupChecklist'
import { loadSetupChecklist } from '@/lib/setup-checklist-server'
import { filterDocumentsByRole } from '@/lib/permissions'
import { loadQuestionnaireSubmitted } from '@/lib/questionnaire-status-server'

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { project: projectParam } = await searchParams
  const supabase = await createClient()

  const user = await getAuthUser()
  if (!user) {
    redirect('/login')
  }

  const [viewAs, roles, showContentKalender] = await Promise.all([
    getActiveViewAs(supabase),
    getUserProjectRoles(),
    userCanAccessContentKalender(supabase),
  ])

  const staffRole = primaryStaffRole(roles)
  const isStaff = !viewAs && (staffRole === 'awg_admin' || staffRole === 'awg_team')
  const isBuchhaltung = !viewAs && !isStaff && staffRole === 'buchhaltung'
  const customerRole = viewAs ? 'geschaeftsfuehrer' : primaryCustomerRole(roles)

  const vorname = user.user_metadata?.vorname as string | undefined
  const greeting = halloGreeting(viewAs?.mode === 'demo' ? 'Lena' : vorname)

  if (isStaff) {
    const [
      { count: companiesCount },
      { count: projectsCount },
      { count: activeProjectsCount },
      { data: staffRoleRows },
      { data: recentProjects },
      upcomingEvents,
    ] = await Promise.all([
      supabase.from('companies').select('id', { count: 'exact', head: true }),
      supabase.from('projects').select('id', { count: 'exact', head: true }),
      supabase.from('projects').select('id', { count: 'exact', head: true }).neq('status', 'abgeschlossen'),
      supabase.from('user_project_roles').select('user_id').in('role', ['awg_admin', 'awg_team']),
      supabase
        .from('projects')
        .select('id, service_type, status, companies(name)')
        .neq('status', 'abgeschlossen')
        .order('created_at', { ascending: false })
        .limit(4),
      getUpcomingEvents(supabase),
    ])

    const teamCount = new Set((staffRoleRows ?? []).map((r) => r.user_id)).size
    const upcomingCount = countEventsWithinDays(upcomingEvents, 14)
    const nextMeeting = upcomingEvents.find((e) => e.type === 'meeting') ?? null

    return (
      <DashboardShell>
        <DashboardHeader
          kicker="AWG Team"
          title={greeting}
          subtitle="Kunden, Projekte und anstehende Termine auf einen Blick."
        />

        <div className="mt-6 flex flex-wrap gap-2">
          <QuickAction href="/admin/kunden/neu" label="+ Kunde" />
          <QuickAction href="/admin/projekte/neu" label="+ Projekt" />
          <QuickAction href="/chat" label="Chat" />
        </div>

        <section className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-3">
          <DashboardCard href="/admin/kunden" label="Kunden">
            {companiesCount ?? 0}
          </DashboardCard>
          <DashboardCard href="/admin/projekte" label="Aktive Projekte">
            {activeProjectsCount ?? 0}
          </DashboardCard>
          <DashboardCard href="/admin/projekte" label="Projekte">
            {projectsCount ?? 0}
          </DashboardCard>
          {staffRole === 'awg_admin' ? (
            <DashboardCard href="/admin/team" label="Team">
              {teamCount}
            </DashboardCard>
          ) : null}
          <DashboardCard href="/admin/termine" label="Kalender" hint="Nächste 14 Tage">
            {upcomingCount}
          </DashboardCard>
          <DashboardCard
            href={nextMeeting ? `/admin/meetings/${nextMeeting.id}` : '/admin/meetings'}
            label="Nächstes Meeting"
            hint={nextMeeting ? nextMeeting.company : 'Kein Meeting geplant'}
          >
            {nextMeeting
              ? new Date(nextMeeting.date).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit' })
              : '—'}
          </DashboardCard>
        </section>

        <Link href="/content-kalender" className={`${btnPrimary} mt-6 w-full`}>
          Content-Kalender öffnen
          <span aria-hidden="true" className="ml-2">→</span>
        </Link>

        <section className="mt-8 rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-base font-medium text-white">Aktuelle Projekte</h2>
            <Link href="/admin/projekte" className="text-sm text-[var(--muted)] hover:text-white">
              Alle anzeigen
            </Link>
          </div>
          {!recentProjects || recentProjects.length === 0 ? (
            (companiesCount ?? 0) > 0 ? (
              <EmptyState
                title="Noch keine laufenden Projekte."
                body="Lege dein erstes Projekt für einen bestehenden Kunden an."
                actionHref="/admin/projekte/neu"
                actionLabel="+ Projekt"
              />
            ) : (
              <EmptyState
                title="Noch keine laufenden Projekte."
                body="Lege zuerst einen Kunden und danach ein Projekt an."
                actionHref="/admin/kunden/neu"
                actionLabel="+ Kunde"
              />
            )
          ) : (
            <ul className="divide-y divide-[var(--hairline)]">
              {recentProjects.map((project) => {
                const company = Array.isArray(project.companies) ? project.companies[0] : project.companies
                return (
                  <li key={project.id}>
                    <Link href={`/admin/projekte/${project.id}`} className="flex items-center justify-between gap-3 py-3">
                      <span>
                        <span className="block text-sm font-medium text-white">{company?.name ?? 'Projekt'}</span>
                        <span className="block text-xs text-[var(--muted)]">
                          {SERVICE_LABELS[project.service_type] ?? project.service_type}
                        </span>
                      </span>
                      <span className="awg-chip">{PROJECT_STATUS_LABELS[project.status] ?? project.status}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </DashboardShell>
    )
  }

  if (isBuchhaltung) {
    redirect('/admin/buchhaltung')
  }

  const projectRoles = viewAs
    ? viewAs.projects.map((project) => ({
        project_id: project.id,
        projects: {
          id: project.id,
          service_type: project.service_type,
          status: project.status,
          companies: { id: viewAs.companyId, name: project.companyName, kundennummer: project.kundennummer },
        },
      }))
    : roles.filter((r) => r.project_id)

  if (projectRoles.length === 0) {
    return (
      <DashboardShell>
        <p className="max-w-xl text-sm leading-relaxed text-[var(--muted)]">
          {viewAs
            ? `${viewAs.companyName} hat noch kein Projekt. Die Kunden-Ansicht bleibt leer, bis ein Projekt angelegt ist.`
            : 'Dein Konto ist noch keinem Projekt zugewiesen. Bitte wende dich an dein AWG-Kontakt.'}
        </p>
      </DashboardShell>
    )
  }

  const selected = projectParam
    ? projectRoles.find((r) => r.project_id === projectParam) ?? projectRoles[0]
    : projectRoles[0]

  const project = selected.projects as unknown as {
    id: string
    service_type: string
    status: string
    companies: { id: string; name: string; kundennummer: string | null }
  }

  const showsDeadlines = hasDeadlines(project.service_type)
  const showsCalendar = hasCalendar(project.service_type)

  const demoSnapshot = viewAs?.mode === 'demo' ? getDemoSnapshot(project.id) : null
  const [
    { count: docsCount },
    { count: linksCount },
    { count: credentialsCount },
    { data: answerRows },
    { data: nextDeadline },
    { data: nextEntry },
    { data: nextMeeting },
    { data: latestDocuments },
  ] = demoSnapshot
    ? [
        { count: demoSnapshot.docsCount },
        { count: demoSnapshot.linksCount },
        { count: demoSnapshot.credentialsCount },
        { data: null },
        { data: demoSnapshot.nextDeadline },
        { data: demoSnapshot.nextEntry },
        { data: null },
        { data: [] },
      ]
    : await Promise.all([
        supabase.from('documents').select('id', { count: 'exact', head: true }).eq('project_id', project.id),
        supabase.from('links').select('id', { count: 'exact', head: true }).eq('project_id', project.id),
        supabase.rpc('get_credentials', { p_project_id: project.id }).then(({ data, error }) => ({
          count: error ? 0 : (data as unknown[] | null)?.length ?? 0,
        })),
        supabase.from('questionnaire_responses').select('question_key, answer').eq('project_id', project.id),
        showsDeadlines
          ? supabase
              .from('deadlines')
              .select('title, due_date')
              .eq('project_id', project.id)
              .gte('due_date', new Date().toISOString().slice(0, 10))
              .order('due_date', { ascending: true })
              .limit(1)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        showsCalendar
          ? supabase
              .from('calendar_entries')
              .select('title, scheduled_at')
              .eq('project_id', project.id)
              .gte('scheduled_at', new Date().toISOString())
              .order('scheduled_at', { ascending: true })
              .limit(1)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        supabase
          .from('meetings')
          .select('id, title, meeting_date')
          .eq('project_id', project.id)
          .gte('meeting_date', new Date().toISOString())
          .order('meeting_date', { ascending: true })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('documents')
          .select('id, doc_type, uploaded_at')
          .eq('project_id', project.id)
          .order('uploaded_at', { ascending: false })
          .limit(8),
      ])

  const answeredCount = demoSnapshot ? demoSnapshot.answeredCount : countAnsweredFromRows(answerRows)
  const totalQuestions = QUESTIONNAIRE_QUESTIONS.length
  const questionnaireOpen = answeredCount < totalQuestions
  const questionnaireSubmitted = demoSnapshot
    ? false
    : await loadQuestionnaireSubmitted(supabase, project.id)
  const activeCount = projectRoles.filter((row) => {
    const item = row.projects as unknown as { status: string }
    return item.status !== 'abgeschlossen'
  }).length
  const visibleRole = customerRole ?? 'ansprechperson'
  const visibleDocs = filterDocumentsByRole(
    ((latestDocuments as { id: string; doc_type: string; uploaded_at: string }[] | null) ?? []),
    visibleRole,
  )
  const newestDoc = visibleDocs[0] ?? null
  const upcomingItems: UpcomingItem[] = []
  if (roleHasCapability(visibleRole, 'meetings') && nextMeeting) {
    upcomingItems.push({
      href: `/projekt/meetings?project=${project.id}`,
      label: nextMeeting.title,
      detail: `Meeting · ${new Date(nextMeeting.meeting_date).toLocaleString('de-AT', { dateStyle: 'medium', timeStyle: 'short' })}`,
    })
  }
  if (newestDoc) {
    upcomingItems.push({
      href: `/projekt/dokumente?project=${project.id}`,
      label: DOC_TYPE_LABELS[newestDoc.doc_type] ?? newestDoc.doc_type,
      detail: `Neu · ${new Date(newestDoc.uploaded_at).toLocaleDateString('de-AT')}`,
    })
  }

  return (
    <DashboardShell>
      <DashboardHeader
        kicker={project.companies.name}
        title={greeting}
        subtitle="Dein AWG Client-Portal"
        meta={SERVICE_LABELS[project.service_type] ?? project.service_type}
      />

      {projectRoles.length > 1 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {projectRoles.map((r) => {
            const p = r.projects as unknown as { id: string; service_type: string }
            const isActive = p.id === project.id
            return (
              <Link
                key={p.id}
                href={`/dashboard?project=${p.id}`}
                className={`rounded-full border px-3 py-1.5 text-sm transition active:scale-95 ${
                  isActive
                    ? 'border-white bg-[var(--cta)] text-[var(--cta-text)]'
                    : 'border-[var(--hairline)] text-white'
                }`}
              >
                {SERVICE_LABELS[p.service_type] ?? p.service_type}
              </Link>
            )
          })}
        </div>
      )}

      <UpcomingSummary items={upcomingItems} />

      <Link href="/chat" className={`${btnPrimary} mt-6 w-full`}>
        Chat öffnen
        <span aria-hidden="true" className="ml-2">→</span>
      </Link>

      {await loadSetupChecklist().then((checklist) =>
        checklist ? <SetupChecklist checklist={checklist} /> : null,
      )}

      <section className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {roleHasCapability(visibleRole, 'projects') ? (
          <DashboardCard href={`/projekt?project=${project.id}`} label="Aktive Projekte" hint="Laufende Kampagnen">
            {activeCount}
          </DashboardCard>
        ) : null}
        {roleHasCapability(visibleRole, 'questionnaire') && !questionnaireSubmitted ? (
          <DashboardCard
            href={`/fragebogen?project=${project.id}`}
            label="Zielgruppenanalyse"
            hint={questionnaireOpen ? 'Noch offen' : 'Vollständig'}
          >
            {answeredCount}
            <span className="text-[var(--muted)]">/{totalQuestions}</span>
          </DashboardCard>
        ) : null}
        {roleHasCapability(visibleRole, 'deadlines') && showsDeadlines ? (
          <DashboardCard
            href={`/projekt/deadlines?project=${project.id}`}
            label="Nächste Deadline"
            hint={nextDeadline ? nextDeadline.title : 'Keine Deadline'}
          >
            {nextDeadline ? new Date(nextDeadline.due_date).toLocaleDateString('de-AT') : '—'}
          </DashboardCard>
        ) : roleHasCapability(visibleRole, 'calendar') && showsCalendar ? (
          <DashboardCard
            href={`/projekt/kalender?project=${project.id}`}
            label="Nächster Termin"
            hint={nextEntry ? nextEntry.title : 'Kein Termin geplant'}
          >
            {nextEntry
              ? new Date(nextEntry.scheduled_at).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit' })
              : '—'}
          </DashboardCard>
        ) : (
          <DashboardCard href={`/projekt/${project.id}`} label="Projektstatus" hint={PROJECT_STATUS_LABELS[project.status] ?? project.status}>
            {PROJECT_STATUS_LABELS[project.status] ?? project.status}
          </DashboardCard>
        )}
        <DashboardCard href={`/projekt/dokumente?project=${project.id}`} label="Dokumente">
          {visibleDocs.length || docsCount || 0}
        </DashboardCard>
        {roleHasCapability(visibleRole, 'links') ? (
          <DashboardCard href={`/projekt/links?project=${project.id}`} label="Links">
            {linksCount ?? 0}
          </DashboardCard>
        ) : null}
        {roleHasCapability(visibleRole, 'credentials') ? (
          <DashboardCard href={`/projekt/zugangsdaten?project=${project.id}`} label="Zugangsdaten">
            {credentialsCount ?? 0}
          </DashboardCard>
        ) : null}
        {roleHasCapability(visibleRole, 'brandKit.read') ? (
          <DashboardCard href={`/projekt/brand-kit?project=${project.id}`} label="Brand-Kit" hint="Farben, Schriften, Dateien">
            →
          </DashboardCard>
        ) : null}
      </section>

      {showContentKalender && roleHasCapability(visibleRole, 'contentCalendar') ? (
        <Link href={`/content-kalender?companyId=${project.companies.id}`} className={`${btnPrimary} mt-6 w-full`}>
          Content-Kalender öffnen
          <span aria-hidden="true" className="ml-2">→</span>
        </Link>
      ) : (
        <Link href={`/projekt/${project.id}`} className={`${btnPrimary} mt-6 w-full`}>
          Projekt öffnen
          <span aria-hidden="true" className="ml-2">→</span>
        </Link>
      )}

      <section className="mt-8 rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-medium text-white">Aktuelle Projekte</h2>
          <Link href={`/projekt?project=${project.id}`} className="text-sm text-[var(--muted)] hover:text-white">
            Alle anzeigen
          </Link>
        </div>
        <ul className="divide-y divide-[var(--hairline)]">
          {projectRoles.map((row) => {
            const item = row.projects as unknown as {
              id: string
              service_type: string
              status: string
              companies: { name: string }
            }
            return (
              <li key={item.id}>
                <Link href={`/projekt/${item.id}`} className="flex items-center justify-between gap-3 py-3">
                  <span>
                    <span className="block text-sm font-medium text-white">
                      {SERVICE_LABELS[item.service_type] ?? item.service_type}
                    </span>
                    <span className="block text-xs text-[var(--muted)]">{item.companies.name}</span>
                  </span>
                  <span className="awg-chip">{PROJECT_STATUS_LABELS[item.status] ?? item.status}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </DashboardShell>
  )
}

function DashboardShell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex w-full max-w-5xl flex-col px-4 pb-10 pt-6 sm:px-8 sm:pt-10">{children}</div>
}

function DashboardHeader({
  kicker,
  title,
  subtitle,
  meta,
}: {
  kicker: string
  title: string
  subtitle: string
  meta?: string
}) {
  return (
    <header className="max-w-2xl">
      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--muted)]">{kicker}</p>
      <h1 className="mt-3 text-3xl font-light tracking-tight text-white sm:text-4xl">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">{subtitle}</p>
      {meta ? <p className="mt-1 text-sm text-[var(--muted-strong)]">{meta}</p> : null}
      <Link href="/profil" className="mt-4 inline-block text-sm text-[var(--muted)] underline underline-offset-4 hover:text-white">
        Profil bearbeiten
      </Link>
    </header>
  )
}
