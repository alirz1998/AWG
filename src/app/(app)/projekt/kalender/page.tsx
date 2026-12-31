import { redirect } from 'next/navigation'
import Link from 'next/link'
import CalendarEntriesList from '@/components/CalendarEntriesList'
import { getDemoOverview } from '@/lib/demo-customer'
import { loadPortalProject } from '@/lib/customer-portal'
import { getCalendarEntries } from '@/lib/project-overview'
import { portalCan } from '@/lib/customer-portal'

export default async function ProjektKalenderPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { project: projectParam } = await searchParams
  const loaded = await loadPortalProject(projectParam)
  if (!loaded.ok) redirect('redirectTo' in loaded ? loaded.redirectTo : '/dashboard')

  if (!portalCan(loaded.portal, 'calendar')) redirect('/dashboard')

  const { project, preview, supabase } = loaded.portal
  const entries =
    preview?.mode === 'demo'
      ? getDemoOverview(project.id).calendarEntries
      : await getCalendarEntries(supabase, project.id)

  return (
    <div className="mx-auto max-w-2xl p-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-white/70">{project.companyName}</p>
          <h1 className="text-2xl font-light" data-tour="kalender">Termine</h1>
        </div>
        <Link
          href="/kalender-abo"
          className="shrink-0 rounded-full border border-[var(--hairline)] px-3 py-1.5 text-sm font-medium"
        >
          Kalender abonnieren
        </Link>
      </div>
      <CalendarEntriesList entries={entries} />
    </div>
  )
}
