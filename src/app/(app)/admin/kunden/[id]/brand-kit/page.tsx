import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import BrandKitPanel from '@/components/BrandKitPanel'
import EmptyState from '@/components/EmptyState'
import { loadBrandKit } from '@/lib/brand-kit'
import { getAuthUser } from '@/lib/auth-session'
import { requireCapability } from '@/lib/permissions-server'
import { createClient } from '@/lib/supabase/server'

export default async function AdminBrandKitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getAuthUser()
  if (!user) redirect('/login')
  await requireCapability('brandKit.write')

  const supabase = await createClient()
  const { data: company } = await supabase.from('companies').select('id, name').eq('id', id).maybeSingle()
  if (!company) notFound()

  const loaded = await loadBrandKit(supabase, company.id)

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-8 sm:py-8">
      <Link href={`/admin/kunden/${company.id}`} className="text-sm text-white/60 underline">
        ← Zurück zu {company.name}
      </Link>
      <h1 className="mb-2 mt-4 text-2xl font-light">Brand-Kit</h1>
      <p className="mb-6 text-sm text-[var(--muted)]">Farben, Schriften und Dateien für {company.name}.</p>
      {loaded.status === 'missing-schema' ? (
        <EmptyState
          title="Brand-Kit ist noch nicht eingerichtet."
          body="Sobald die Datenbank-Migration eingespielt ist, kannst du hier Farben, Schriften und Dateien pflegen."
        />
      ) : loaded.status === 'error' ? (
        <EmptyState title="Brand-Kit konnte nicht geladen werden." body="Bitte später erneut versuchen." />
      ) : (
        <BrandKitPanel companyId={company.id} kit={loaded.kit} assets={loaded.assets} editable />
      )}
    </div>
  )
}
