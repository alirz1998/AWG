import Link from 'next/link'
import { redirect } from 'next/navigation'
import BrandKitPanel from '@/components/BrandKitPanel'
import EmptyState from '@/components/EmptyState'
import { loadBrandKit } from '@/lib/brand-kit'
import { loadPortalProject } from '@/lib/customer-portal'
import { requireCapability } from '@/lib/permissions-server'
import { createClient } from '@/lib/supabase/server'

export default async function ProjektBrandKitPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>
}) {
  const { project: projectParam } = await searchParams
  await requireCapability('brandKit.read')
  const loaded = await loadPortalProject(projectParam)
  if (!loaded.ok) redirect('redirectTo' in loaded ? loaded.redirectTo : '/dashboard')

  const { project, preview } = loaded.portal
  const supabase = await createClient()
  const companyId =
    preview?.companyId ??
    (
      await supabase.from('projects').select('company_id').eq('id', project.id).maybeSingle()
    ).data?.company_id

  if (!companyId || preview?.mode === 'demo') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6 sm:px-8">
        <h1 className="text-2xl font-light">Brand-Kit</h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          {preview?.mode === 'demo'
            ? 'In der Demo-Ansicht gibt es kein echtes Brand-Kit.'
            : 'Für dieses Projekt ist keine Firma hinterlegt.'}
        </p>
      </div>
    )
  }

  const kit = await loadBrandKit(supabase, companyId)

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-8">
      <Link href={`/projekt/${project.id}`} className="text-sm text-white/60 underline">
        ← Zurück zum Projekt
      </Link>
      <h1 className="mb-2 mt-4 text-2xl font-light">Brand-Kit</h1>
      <p className="mb-6 text-sm text-[var(--muted)]">Farben antippen, um den Hex-Wert zu kopieren.</p>
      {kit.status === 'missing-schema' ? (
        <EmptyState
          title="Brand-Kit folgt in Kürze."
          body="Die Markenunterlagen sind in dieser Umgebung noch nicht freigeschaltet."
        />
      ) : kit.status === 'error' ? (
        <EmptyState title="Brand-Kit konnte nicht geladen werden." />
      ) : (
        <BrandKitPanel companyId={companyId} kit={kit.kit} assets={kit.assets} editable={false} />
      )}
    </div>
  )
}
