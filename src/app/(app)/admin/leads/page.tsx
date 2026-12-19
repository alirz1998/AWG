import Link from 'next/link'
import { redirect } from 'next/navigation'
import LeadsAdmin from '@/components/LeadsAdmin'
import { createClient } from '@/lib/supabase/server'
import { isLeadStatus, type MarketingLead } from '@/lib/marketing-leads'

export const dynamic = 'force-dynamic'

export default async function AdminLeadsPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <h1 className="text-2xl font-light">Marketinganalyse-Leads</h1>
        <p className="mt-3 text-sm text-white/70">Supabase ist serverseitig noch nicht eingerichtet.</p>
      </div>
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: roles } = await supabase
    .from('user_project_roles')
    .select('role')
    .in('role', ['awg_admin', 'awg_team'])

  const isStaff = (roles ?? []).length > 0

  return (
    <div className="mx-auto max-w-2xl p-8">
      <Link href="/admin/kunden" className="text-sm text-[var(--muted)] underline">
        ← Zurück zu Kunden
      </Link>
      <div className="mb-2 mt-4 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-light">Marketinganalyse-Leads</h1>
        <Link href="/analyse" className="text-sm text-[var(--muted)] underline">
          Öffentliche Seite
        </Link>
      </div>
      <p className="mb-6 text-sm text-white/60">
        Anfragen über die kostenlose Marketinganalyse, neueste zuerst. Unbestätigt heißt: die E-Mail wurde noch nicht über den Link bestätigt.
      </p>

      {!isStaff ? (
        <p className="text-sm text-white/70">Dieser Bereich ist nur für das AWG-Team.</p>
      ) : (
        <LeadsLoader />
      )}
    </div>
  )
}

async function LeadsLoader() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('marketing_leads')
    .select(
      'id, company_name, contact_name, email, website, website_check, newsletter_opt_in, answers, score, category_label, status, email_confirmed_at, newsletter_confirmed_at, converted_company_id, created_at'
    )
    .order('created_at', { ascending: false })

  if (error) {
    const missing = /marketing_leads|does not exist|schema cache/i.test(error.message)
    return (
      <p className="text-sm text-white/70">
        {missing
          ? 'Die Tabelle marketing_leads fehlt noch. Bitte supabase/migration_marketing_leads.sql im Supabase-SQL-Editor ausführen.'
          : 'Leads konnten nicht geladen werden.'}
      </p>
    )
  }

  const leads = (data ?? []).flatMap((row) => {
    if (!isLeadStatus(row.status)) return []
    const lead: MarketingLead = {
      id: row.id,
      company_name: row.company_name,
      contact_name: row.contact_name,
      email: row.email,
      website: row.website,
      website_check: row.website_check,
      newsletter_opt_in: row.newsletter_opt_in,
      answers: row.answers,
      score: row.score,
      category_label: row.category_label,
      status: row.status,
      email_confirmed_at: row.email_confirmed_at,
      newsletter_confirmed_at: row.newsletter_confirmed_at,
      converted_company_id: row.converted_company_id,
      created_at: row.created_at,
    }
    return [lead]
  })

  return <LeadsAdmin leads={leads} />
}
