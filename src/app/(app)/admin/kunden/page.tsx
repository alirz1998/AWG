import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import ViewAsStartForm from '@/components/ViewAsStartForm'
import { isMissingMetricoolColumn } from '@/lib/content-kalender'
import { userIsAwgStaff } from '@/lib/view-as-server'

export default async function AdminKundenPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  const isStaff = await userIsAwgStaff(supabase, user.id)

  const withMetricool = await supabase
    .from('companies')
    .select('id, name, branche, kundennummer, metricool_blog_id')
    .order('created_at', { ascending: false })

  const metricoolReady = !withMetricool.error || !isMissingMetricoolColumn(withMetricool.error)
  const { data: companies } = metricoolReady
    ? withMetricool
    : await supabase
        .from('companies')
        .select('id, name, branche, kundennummer')
        .order('created_at', { ascending: false })

  return (
    <div className="mx-auto max-w-2xl p-8">
      <Link href="/dashboard" className="text-sm text-white/60 underline">
        ← Zurück zum Dashboard
      </Link>
      <div className="mb-6 mt-4 flex items-center justify-between">
        <h1 className="text-2xl font-light">Kunden</h1>
        <Link
          href="/admin/kunden/neu"
          className="rounded-full bg-[var(--field)] px-4 py-2 text-sm font-medium text-white transition active:scale-95 active:brightness-90"
        >
          + Kunde hinzufügen
        </Link>
      </div>

      {!companies || companies.length === 0 ? (
        <div className="space-y-4">
          <p className="text-sm text-white/60">Noch keine Kunden angelegt.</p>
          {isStaff && (
            <ViewAsStartForm
              target="demo"
              label="Demo-Kunden ansehen"
              className="min-h-11 w-full rounded-full bg-[var(--field)] px-4 py-2.5 text-sm font-medium text-white transition active:scale-95 active:brightness-90 sm:w-auto"
            />
          )}
        </div>
      ) : (
        <ul className="space-y-2">
          {companies.map((c) => (
            <li key={c.id} className="rounded-2xl bg-[var(--card)] p-4 text-sm">
              <Link href={`/admin/kunden/${c.id}`} className="block transition hover:brightness-110">
                <p className="font-medium">{c.name}</p>
                {c.branche && <p className="text-white/60">{c.branche}</p>}
                <p className="text-white/50">
                  {c.kundennummer ? `Kundennummer: ${c.kundennummer}` : 'Keine Kundennummer vergeben'}
                </p>
                {metricoolReady ? (
                  <p className="text-white/50">
                    {'metricool_blog_id' in c && c.metricool_blog_id
                      ? 'Metricool verknüpft'
                      : 'Metricool nicht verknüpft'}
                  </p>
                ) : null}
              </Link>
              {isStaff && (
                <div className="mt-3">
                  <ViewAsStartForm target="company" companyId={c.id} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
