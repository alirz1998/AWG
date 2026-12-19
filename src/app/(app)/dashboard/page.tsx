import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import NavMenu from '@/components/NavMenu'
import DashboardCard from '@/components/DashboardCard'
import { STAFF_NAV_ITEMS, getClientNavItems } from '@/lib/navigation'
import { SERVICE_LABELS } from '@/lib/labels'
import { QUESTIONNAIRE_QUESTIONS, countAnsweredFromRows } from '@/lib/questionnaire'
import { hasDeadlines, hasCalendar } from '@/lib/project-features'
import { getUpcomingEvents, countEventsWithinDays } from '@/lib/calendar-overview'
import { getDemoSnapshot } from '@/lib/demo-customer'
import { getActiveViewAs } from '@/lib/view-as-server'
import { userCanAccessContentKalender } from '@/lib/content-kalender-access-server'

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { project: projectParam } = await searchParams
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  const viewAs = await getActiveViewAs(supabase)

  const { data: roles } = viewAs
    ? { data: null }
    : await supabase
        .from('user_project_roles')
        .select('role, project_id, projects(id, service_type, status, companies(id, name, kundennummer))')

  // AWG-Staff hat keine eigenen Kundenprojekte -> eigene Ansicht.
  // Im Vorschaumodus sieht dieselbe Person stattdessen die Kunden-Oberfläche.
  const isStaff = !viewAs && roles?.some((r) => r.role === 'awg_admin' || r.role === 'awg_team')
  // Buchhaltung sieht keine Kundendaten, nur die Rechnungen -> direkt dorthin
  const isBuchhaltung = !viewAs && !isStaff && roles?.some((r) => r.role === 'buchhaltung')

  const vorname = user.user_metadata?.vorname as string | undefined
  const displayName = viewAs?.mode === 'demo' ? 'Lena' : vorname || user.email
  const showContentKalender = await userCanAccessContentKalender(supabase)

  if (isStaff) {
    const [
      { count: companiesCount },
      { count: projectsCount },
      { count: activeProjectsCount },
      { data: staffRoleRows },
      upcomingEvents,
    ] = await Promise.all([
      supabase.from('companies').select('*', { count: 'exact', head: true }),
      supabase.from('projects').select('*', { count: 'exact', head: true }),
      supabase.from('projects').select('*', { count: 'exact', head: true }).neq('status', 'abgeschlossen'),
      supabase.from('user_project_roles').select('user_id').in('role', ['awg_admin', 'awg_team']),
      getUpcomingEvents(supabase),
    ])

    const teamCount = new Set((staffRoleRows ?? []).map((r) => r.user_id)).size

    const upcomingCount = countEventsWithinDays(upcomingEvents, 14)
    const nextMeeting = upcomingEvents.find((e) => e.type === 'meeting') ?? null

    return (
      <DashboardShell navItems={STAFF_NAV_ITEMS}>
        <DashboardHeader
          kicker="AWG Team"
          title={`Willkommen, ${displayName}`}
          subtitle="Kunden, Projekte und anstehende Termine auf einen Blick."
        />

        <section className="mt-10">
          <SectionLabel>Kennzahlen</SectionLabel>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <DashboardCard href="/admin/kunden" label="Kunden">
              {companiesCount ?? 0}
            </DashboardCard>
            <DashboardCard href="/admin/projekte" label="Projekte">
              {projectsCount ?? 0}
            </DashboardCard>
            <DashboardCard href="/admin/projekte" label="Laufende Projekte">
              {activeProjectsCount ?? 0}
            </DashboardCard>
            <DashboardCard href="/admin/team" label="Team">
              {teamCount}
            </DashboardCard>
            <DashboardCard href="/admin/termine" label="Kalender" hint="Nächste 14 Tage">
              {upcomingCount}
            </DashboardCard>
            <DashboardCard
              href={nextMeeting ? `/admin/projekte/${nextMeeting.projectId}` : '/admin/meetings'}
              label="Nächstes Meeting"
              hint={nextMeeting ? nextMeeting.company : 'Kein Meeting geplant'}
            >
              {nextMeeting
                ? new Date(nextMeeting.date).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit' })
                : '—'}
            </DashboardCard>
          </div>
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
    : (roles ?? []).filter((r) => r.project_id)

  if (projectRoles.length === 0) {
    return (
      <DashboardShell navItems={[]}>
        <p className="max-w-xl text-sm leading-relaxed text-[var(--awg-muted-strong)]">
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
  ] = demoSnapshot
    ? [
        { count: demoSnapshot.docsCount },
        { count: demoSnapshot.linksCount },
        { count: demoSnapshot.credentialsCount },
        { data: null },
        { data: demoSnapshot.nextDeadline },
        { data: demoSnapshot.nextEntry },
      ]
    : await Promise.all([
        supabase.from('documents').select('*', { count: 'exact', head: true }).eq('project_id', project.id),
        supabase.from('links').select('*', { count: 'exact', head: true }).eq('project_id', project.id),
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
      ])

  const answeredCount = demoSnapshot ? demoSnapshot.answeredCount : countAnsweredFromRows(answerRows)
  const totalQuestions = QUESTIONNAIRE_QUESTIONS.length
  const questionnaireOpen = answeredCount < totalQuestions

  return (
    <DashboardShell
      navItems={getClientNavItems(project.id, project.service_type, project.companies.id, showContentKalender)}
    >
      <DashboardHeader
        kicker={project.companies.name}
        title={`Willkommen, ${displayName}`}
        subtitle={SERVICE_LABELS[project.service_type] ?? project.service_type}
        meta={project.companies.kundennummer ? `Kundennummer ${project.companies.kundennummer}` : undefined}
      />

      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Link href={`/projekt/${project.id}`} className="text-[var(--awg-olive)] underline decoration-[var(--awg-hairline)] underline-offset-4">
          Projekt im Detail ansehen
        </Link>
        {showContentKalender ? (
          <Link
            href={`/content-kalender?companyId=${project.companies.id}`}
            className="text-[var(--awg-olive)] underline decoration-[var(--awg-hairline)] underline-offset-4"
          >
            Content-Kalender öffnen
          </Link>
        ) : null}
      </div>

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
                    ? 'border-[var(--awg-dark)] bg-[var(--awg-dark)] text-white'
                    : 'border-[var(--awg-hairline)] bg-white text-[var(--awg-dark)]'
                }`}
              >
                {SERVICE_LABELS[p.service_type] ?? p.service_type}
              </Link>
            )
          })}
        </div>
      )}

      <section className="mt-10">
        <SectionLabel>Projektstand</SectionLabel>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {showsDeadlines && (
            <DashboardCard
              href={`/projekt/deadlines?project=${project.id}`}
              label="Nächste Deadline"
              hint={nextDeadline ? nextDeadline.title : 'Keine Deadline'}
            >
              {nextDeadline ? new Date(nextDeadline.due_date).toLocaleDateString('de-AT') : '—'}
            </DashboardCard>
          )}

          {showsCalendar && (
            <DashboardCard
              href={`/projekt/kalender?project=${project.id}`}
              label="Nächster Termin"
              hint={nextEntry ? nextEntry.title : 'Kein Termin geplant'}
            >
              {nextEntry
                ? new Date(nextEntry.scheduled_at).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit' })
                : '—'}
            </DashboardCard>
          )}

          <DashboardCard
            href={`/fragebogen?project=${project.id}`}
            label="Zielgruppenanalyse"
            hint={questionnaireOpen ? 'Noch offen' : 'Vollständig'}
          >
            {answeredCount}
            <span className="text-[var(--awg-muted)]">/{totalQuestions}</span>
          </DashboardCard>

          <DashboardCard href={`/projekt/dokumente?project=${project.id}`} label="Dokumente">
            {docsCount ?? 0}
          </DashboardCard>

          <DashboardCard href={`/projekt/links?project=${project.id}`} label="Links">
            {linksCount ?? 0}
          </DashboardCard>

          <DashboardCard href={`/projekt/zugangsdaten?project=${project.id}`} label="Zugangsdaten">
            {credentialsCount ?? 0}
          </DashboardCard>
        </div>
      </section>
    </DashboardShell>
  )
}

function DashboardShell({
  navItems,
  children,
}: {
  navItems: Parameters<typeof NavMenu>[0]['items']
  children: React.ReactNode
}) {
  return (
    <div className="mx-auto flex min-h-[80vh] w-full max-w-5xl flex-col px-4 pb-16 pt-6 sm:px-8 sm:pt-10">
      <div className="mb-8 flex items-center justify-between gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/AWG_logo_braun.png" alt="AWG" className="h-8 w-auto sm:h-9" />
        {navItems.length > 0 ? <NavMenu items={navItems} /> : null}
      </div>
      {children}
    </div>
  )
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
      <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--awg-muted)]">{kicker}</p>
      <h1 className="mt-3 text-3xl font-light tracking-tight text-[var(--awg-dark)] sm:text-4xl">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--awg-muted-strong)] sm:text-base">{subtitle}</p>
      {meta ? <p className="mt-1 text-sm text-[var(--awg-muted)]">{meta}</p> : null}
      <Link
        href="/profil"
        className="mt-4 inline-block text-sm text-[var(--awg-olive)] underline decoration-[var(--awg-hairline)] underline-offset-4"
      >
        Profil bearbeiten
      </Link>
    </header>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--awg-muted)]">{children}</h2>
}
