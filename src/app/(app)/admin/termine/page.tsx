import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getUpcomingEvents, type CalendarEventType } from '@/lib/calendar-overview'

const TYPE_LABELS: Record<CalendarEventType, string> = {
  deadline: 'Deadline',
  termin: 'Drehtermin',
  meeting: 'Meeting',
}

const TYPE_STYLES: Record<CalendarEventType, string> = {
  deadline: 'border border-[var(--hairline)] bg-white/5 text-white',
  termin: 'border border-[var(--hairline)] bg-white/5 text-white',
  meeting: 'border border-[var(--hairline)] bg-white/5 text-white',
}

export default async function AdminTerminePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  const events = await getUpcomingEvents(supabase)

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-light text-white">Kalender</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Alle anstehenden Deadlines, Drehtermine und Meetings über alle Kunden hinweg.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/meetings"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--cta)] px-4 text-sm font-medium text-[var(--cta-text)]"
          >
            + Neu
          </Link>
          <Link
            href="/kalender-abo"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--hairline)] px-4 text-sm font-medium text-white"
          >
            Kalender abonnieren
          </Link>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="space-y-3">
          <p className="text-sm text-white/60">Nichts Anstehendes. Lege ein Meeting, eine Deadline oder einen Termin an.</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/meetings" className="rounded-full border border-[var(--hairline)] px-4 py-2 text-sm text-white">
              Meeting
            </Link>
            <Link href="/admin/deadlines" className="rounded-full border border-[var(--hairline)] px-4 py-2 text-sm text-white">
              Deadline
            </Link>
            <Link href="/admin/kalender" className="rounded-full border border-[var(--hairline)] px-4 py-2 text-sm text-white">
              Termin
            </Link>
          </div>
        </div>
      ) : (
        <ul className="space-y-2">
          {events.map((event) => {
            const isDeadline = event.type === 'deadline'
            let dateLabel = isDeadline
              ? new Date(event.date).toLocaleDateString('de-AT')
              : new Date(event.date).toLocaleString('de-AT', { dateStyle: 'medium', timeStyle: 'short' })
            if (event.endDate) {
              dateLabel += ` – ${new Date(event.endDate).toLocaleTimeString('de-AT', { timeStyle: 'short' })}`
            }

            const href =
              event.type === 'termin'
                ? `/admin/kalender/${event.id}`
                : event.type === 'meeting'
                  ? `/admin/meetings/${event.id}`
                  : `/admin/projekte/${event.projectId}`

            return (
              <li key={`${event.type}-${event.id}`}>
                <Link
                  href={href}
                  className="block rounded-2xl bg-[var(--card)] p-4 text-sm transition active:scale-[0.98] hover:brightness-110 active:brightness-95"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${TYPE_STYLES[event.type]}`}>
                      {TYPE_LABELS[event.type]}
                    </span>
                    <span className="text-white/70">{dateLabel}</span>
                  </div>
                  <p className="font-medium">{event.title}</p>
                  <p className="text-white/60">
                    {event.company} — {event.service}
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
