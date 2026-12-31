import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import ViewAsStartForm from '@/components/ViewAsStartForm'
import { isMissingMetricoolColumn } from '@/lib/content-kalender'
import { userIsAwgStaff } from '@/lib/view-as-server'
import { getAuthUser } from '@/lib/auth-session'
import { btnPrimary, btnSecondary } from '@/lib/ui'
import ChatUnreadBadge from '@/components/ChatUnreadBadge'

export default async function AdminKundenPage() {
  const supabase = await createClient()

  const user = await getAuthUser()
  if (!user) {
    redirect('/login')
  }

  const [isStaff, withMetricool] = await Promise.all([
    userIsAwgStaff(supabase, user.id),
    supabase
      .from('companies')
      .select('id, name, branche, kundennummer, metricool_blog_id')
      .order('created_at', { ascending: false }),
  ])

  const metricoolReady = !withMetricool.error || !isMissingMetricoolColumn(withMetricool.error)
  const { data: companies } = metricoolReady
    ? withMetricool
    : await supabase
        .from('companies')
        .select('id, name, branche, kundennummer')
        .order('created_at', { ascending: false })

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="mb-6 flex flex-col gap-4">
        <h1 className="text-2xl font-light text-white">Kunden</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/kunden/neu" className={btnPrimary}>
            + Kunde
          </Link>
          <Link href="/admin/einladungen" className={btnSecondary}>
            Kunde / Person einladen
          </Link>
          <Link href="/admin/leads" className={btnSecondary}>
            Marketinganalyse-Leads
          </Link>
        </div>
      </div>

      {!companies || companies.length === 0 ? (
        <div className="space-y-4">
          <p className="text-sm text-[var(--muted)]">Noch keine Kunden angelegt. Lege den ersten Kunden an, dann kannst du Projekte und Einladungen ergänzen.</p>
          {isStaff && (
            <ViewAsStartForm
              target="demo"
              label="Demo-Kunden ansehen"
              className={`${btnPrimary} w-full sm:w-auto`}
            />
          )}
        </div>
      ) : (
        <ul className="space-y-2">
          {companies.map((c) => (
            <li key={c.id} className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4 text-sm">
              <Link href={`/admin/kunden/${c.id}`} className="block transition hover:brightness-110">
                <p className="flex items-center justify-between gap-3 font-medium text-white">
                  <span>{c.name}</span>
                  <ChatUnreadBadge companyId={c.id} />
                </p>
                {c.branche && <p className="text-[var(--muted)]">{c.branche}</p>}
                <p className="text-[var(--muted-strong)]">
                  {c.kundennummer ? `Kundennummer: ${c.kundennummer}` : 'Keine Kundennummer vergeben'}
                </p>
                {metricoolReady ? (
                  <p className="text-[var(--muted-strong)]">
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
