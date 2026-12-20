import { redirect } from 'next/navigation'
import Link from 'next/link'
import DeadlinesList from '@/components/DeadlinesList'
import { getDemoOverview } from '@/lib/demo-customer'
import { loadPortalProject } from '@/lib/customer-portal'
import { getDeadlines } from '@/lib/project-overview'
import { portalCan } from '@/lib/customer-portal'

export default async function ProjektDeadlinesPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { project: projectParam } = await searchParams
  const loaded = await loadPortalProject(projectParam)
  if (!loaded.ok) redirect('redirectTo' in loaded ? loaded.redirectTo : '/dashboard')

  if (!portalCan(loaded.portal, 'deadlines')) redirect('/dashboard')

  const { project, preview, supabase } = loaded.portal
  const deadlines =
    preview?.mode === 'demo' ? getDemoOverview(project.id).deadlines : await getDeadlines(supabase, project.id)

  return (
    <div className="mx-auto max-w-2xl p-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-white/70">{project.companyName}</p>
          <h1 className="text-2xl font-light">Deadlines</h1>
        </div>
        <Link
          href={`/dashboard?project=${project.id}`}
          className="shrink-0 rounded-full border border-white/30 px-3 py-1.5 text-sm font-medium"
        >
          Zurück
        </Link>
      </div>
      <DeadlinesList deadlines={deadlines} />
    </div>
  )
}
