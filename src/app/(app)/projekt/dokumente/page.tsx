import { redirect } from 'next/navigation'
import Link from 'next/link'
import DocumentsList from '@/components/DocumentsList'
import { getDemoOverview } from '@/lib/demo-customer'
import { loadPortalProject } from '@/lib/customer-portal'
import { getDocuments } from '@/lib/project-overview'
import { filterDocumentsByRole } from '@/lib/permissions'
import { markSetupViewed } from '@/lib/setup-checklist-server'

export default async function ProjektDokumentePage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { project: projectParam } = await searchParams
  const loaded = await loadPortalProject(projectParam)
  if (!loaded.ok) redirect('redirectTo' in loaded ? loaded.redirectTo : '/dashboard')

  const { project, preview, supabase, role } = loaded.portal
  if (!preview) await markSetupViewed('document')

  const documents = filterDocumentsByRole(
    preview?.mode === 'demo' ? getDemoOverview(project.id).documents : await getDocuments(supabase, project.id),
    role === 'awg_staff' ? 'awg_admin' : role,
  )

  return (
    <div className="mx-auto max-w-2xl p-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-white/70">{project.companyName}</p>
          <h1 className="text-2xl font-light" data-tour="dokumente">Dokumente</h1>
        </div>
        <Link
          href={`/dashboard?project=${project.id}`}
          className="shrink-0 rounded-full border border-white/30 px-3 py-1.5 text-sm font-medium"
        >
          Zurück
        </Link>
      </div>
      <DocumentsList documents={documents} />
    </div>
  )
}
