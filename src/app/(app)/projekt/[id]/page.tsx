import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import CalendarEntriesList from '@/components/CalendarEntriesList'
import DocumentsList from '@/components/DocumentsList'
import MeetingsList from '@/components/MeetingsList'
import { loadPortalProject, loadProjectContent, portalCan } from '@/lib/customer-portal'
import { DOC_TYPE_LABELS, PROJECT_STATUS_LABELS, SERVICE_LABELS } from '@/lib/labels'
import { loadQuestionnaireSubmitted } from '@/lib/questionnaire-status-server'

const TABS = [
  { id: 'uebersicht', label: 'Übersicht' },
  { id: 'dokumente', label: 'Dokumente' },
  { id: 'meilensteine', label: 'Meilensteine' },
  { id: 'termine', label: 'Termine' },
] as const

type TabId = (typeof TABS)[number]['id']

function isTab(value: string | undefined): value is TabId {
  return TABS.some((tab) => tab.id === value)
}

export default async function ProjektDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const { id } = await params
  const { tab } = await searchParams
  const loaded = await loadPortalProject(id, { strict: true })
  if (!loaded.ok) {
    if ('notFound' in loaded) notFound()
    redirect(loaded.redirectTo)
  }

  const { project, projects, preview } = loaded.portal
  const content = await loadProjectContent(loaded.portal)
  const questionnaireSubmitted = preview?.mode === 'demo'
    ? false
    : await loadQuestionnaireSubmitted(loaded.portal.supabase, project.id)
  const active: TabId = isTab(tab) ? tab : 'uebersicht'
  const invoices = portalCan(loaded.portal, 'documents.commercial')
    ? content.documents.filter((doc) => doc.doc_type === 'rechnung')
    : []
  const upcomingMeetings = content.meetings.filter((meeting) => meeting.meeting_date >= new Date().toISOString())
  const upcomingEntries = content.calendarEntries.filter((entry) => entry.scheduled_at >= new Date().toISOString())

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-8">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-white/70">{project.companyName}</p>
          <h1 className="text-2xl font-light">{SERVICE_LABELS[project.service_type] ?? project.service_type}</h1>
          <p className="text-sm text-white/60">
            {PROJECT_STATUS_LABELS[project.status] ?? project.status}
            {project.kundennummer ? ` · ${project.kundennummer}` : ''}
          </p>
        </div>
        <Link
          href={`/dashboard?project=${project.id}`}
          className="shrink-0 rounded-full border border-white/30 px-3 py-2 text-sm font-medium"
        >
          Zurück
        </Link>
      </div>

      {preview && (
        <p className="mb-4 text-sm text-white/70">
          {preview.mode === 'demo'
            ? 'Demo-Projekt mit Beispieldaten. Es wird nichts gespeichert.'
            : 'Nur Lesen. Änderungen an echten Kundendaten sind in dieser Ansicht aus.'}
        </p>
      )}

      {projects.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {projects.map((item) => (
            <Link
              key={item.id}
              href={`/projekt/${item.id}`}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition active:scale-95 ${
                item.id === project.id ? 'border-white bg-[var(--field)]' : 'border-white/30'
              }`}
            >
              {SERVICE_LABELS[item.service_type] ?? item.service_type}
            </Link>
          ))}
        </div>
      )}

      <nav className="mb-6 flex gap-2 overflow-x-auto pb-1" aria-label="Projektbereiche">
        {TABS.map((item) => (
          <Link
            key={item.id}
            href={`/projekt/${project.id}?tab=${item.id}`}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium ${
              active === item.id ? 'bg-[var(--field)] text-white' : 'border border-white/30 text-white/80'
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {active === 'uebersicht' && (
        <div className="space-y-4">
          <section className="rounded-3xl bg-[var(--card)] p-5">
            <h2 className="mb-2 font-medium">Status</h2>
            <p className="text-sm text-white/70">{PROJECT_STATUS_LABELS[project.status] ?? project.status}</p>
            <p className="mt-2 text-sm text-white/70">
              {content.milestones.filter((item) => item.state === 'erledigt').length} von {content.milestones.length}{' '}
              Meilensteinen erledigt
            </p>
          </section>

          <section className="rounded-3xl bg-[var(--card)] p-5">
            <h2 className="mb-2 font-medium">Nächste Termine</h2>
            {upcomingEntries.length === 0 && upcomingMeetings.length === 0 ? (
              <p className="text-sm text-white/60">Keine anstehenden Termine.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {upcomingEntries.slice(0, 3).map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3">
                    <span>{entry.title}</span>
                    <span className="shrink-0 text-white/60">
                      {new Date(entry.scheduled_at).toLocaleDateString('de-AT')}
                    </span>
                  </li>
                ))}
                {upcomingMeetings.slice(0, 3).map((meeting) => (
                  <li key={meeting.id} className="flex items-center justify-between gap-3">
                    <span>{meeting.title}</span>
                    <span className="shrink-0 text-white/60">
                      {new Date(meeting.meeting_date).toLocaleDateString('de-AT')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {portalCan(loaded.portal, 'brandKit.read') ? (
            <Link
              href={`/projekt/brand-kit?project=${project.id}`}
              className="block rounded-full bg-[var(--field)] px-4 py-3 text-center text-sm font-medium text-white"
            >
              Brand-Kit öffnen
            </Link>
          ) : null}

          {portalCan(loaded.portal, 'documents.commercial') ? (
          <section className="rounded-3xl bg-[var(--card)] p-5">
            <h2 className="mb-2 font-medium">Rechnungen</h2>
            {invoices.length === 0 ? (
              <p className="text-sm text-white/60">Keine Rechnung hinterlegt.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {invoices.map((invoice) => (
                  <li key={invoice.id} className="flex items-center justify-between gap-3">
                    <span>{DOC_TYPE_LABELS[invoice.doc_type] ?? invoice.doc_type}</span>
                    <span className="shrink-0 text-white/60">
                      {new Date(invoice.uploaded_at).toLocaleDateString('de-AT')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          ) : null}

          {portalCan(loaded.portal, 'questionnaire') ? (
            <Link
              href={`/fragebogen?project=${project.id}`}
              className="block rounded-full bg-[var(--field)] px-4 py-3 text-center text-sm font-medium text-white"
            >
              {questionnaireSubmitted ? 'Fragebogen ansehen' : 'Zielgruppenanalyse öffnen'}
            </Link>
          ) : null}
        </div>
      )}

      {active === 'dokumente' && (
        <div className="rounded-3xl bg-[var(--card)] p-5">
          <DocumentsList documents={content.documents} />
        </div>
      )}

      {active === 'meilensteine' && (
        <div className="rounded-3xl bg-[var(--card)] p-5">
          {content.milestones.length === 0 ? (
            <p className="text-sm text-white/60">Noch keine Meilensteine hinterlegt.</p>
          ) : (
            <ul className="space-y-2">
              {content.milestones.map((milestone) => (
                <li
                  key={milestone.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[var(--surface)] p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{milestone.title}</p>
                    <p className="text-white/60">{new Date(milestone.due_date).toLocaleDateString('de-AT')}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                      milestone.state === 'erledigt' ? 'border border-[var(--hairline)] bg-white/10 text-white' : 'border border-[var(--hairline)] text-[var(--muted)]'
                    }`}
                  >
                    {milestone.state === 'erledigt' ? 'Erledigt' : 'Offen'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {active === 'termine' && (
        <div className="space-y-4">
          {portalCan(loaded.portal, 'calendar') ? (
            <section className="rounded-3xl bg-[var(--card)] p-5">
              <h2 className="mb-3 font-medium">Kalender</h2>
              <CalendarEntriesList entries={content.calendarEntries} />
            </section>
          ) : null}
          {portalCan(loaded.portal, 'meetings') ? (
            <section className="rounded-3xl bg-[var(--card)] p-5">
              <h2 className="mb-3 font-medium">Meetings</h2>
              <MeetingsList meetings={content.meetings} />
            </section>
          ) : (
            <p className="text-sm text-white/60">Für diese Rolle gibt es hier keine Termine.</p>
          )}
        </div>
      )}
    </div>
  )
}
