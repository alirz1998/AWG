import { redirect } from 'next/navigation'
import Link from 'next/link'
import MeetingsList from '@/components/MeetingsList'
import { getDemoOverview } from '@/lib/demo-customer'
import { loadPortalProject } from '@/lib/customer-portal'
import { getMeetings } from '@/lib/project-overview'
import { portalCan } from '@/lib/customer-portal'
import { markSetupViewed } from '@/lib/setup-checklist-server'

export default async function ProjektMeetingsPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { project: projectParam } = await searchParams
  const loaded = await loadPortalProject(projectParam)
  if (!loaded.ok) redirect('redirectTo' in loaded ? loaded.redirectTo : '/dashboard')

  if (!portalCan(loaded.portal, 'meetings')) redirect('/dashboard')

  const { project, preview, supabase } = loaded.portal
  if (!preview) await markSetupViewed('meeting')
  const meetings =
    preview?.mode === 'demo' ? getDemoOverview(project.id).meetings : await getMeetings(supabase, project.id)

  return (
    <div className="mx-auto max-w-2xl p-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-white/70">{project.companyName}</p>
          <h1 className="text-2xl font-light">Meetings</h1>
        </div>
        <Link
          href={`/dashboard?project=${project.id}`}
          className="shrink-0 rounded-full border border-white/30 px-3 py-1.5 text-sm font-medium"
        >
          Zurück
        </Link>
      </div>
      <MeetingsList meetings={meetings} />
    </div>
  )
}
