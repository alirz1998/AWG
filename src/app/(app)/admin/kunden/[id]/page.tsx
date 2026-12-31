import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { SERVICE_LABELS, PROJECT_STATUS_LABELS } from '@/lib/labels'
import KundennummerEditor from '@/components/KundennummerEditor'
import DeleteCompanyButton from '@/components/DeleteCompanyButton'
import MetricoolBrandEditor from '@/components/MetricoolBrandEditor'
import ViewAsStartForm from '@/components/ViewAsStartForm'
import { isMissingMetricoolColumn } from '@/lib/content-kalender'
import { userIsAwgStaff } from '@/lib/view-as-server'
import { getAuthUser } from '@/lib/auth-session'
import { getCallerAccess } from '@/lib/permissions-server'
import { rolesHaveCapability } from '@/lib/permissions'
import { duplicateKundennummerHint } from '@/lib/kundennummer'
import CompanyChatAssignees from '@/components/CompanyChatAssignees'
import ChatUnreadBadge from '@/components/ChatUnreadBadge'
import QuestionnaireUnlockButton from '@/components/QuestionnaireUnlockButton'
import { loadQuestionnaireSubmissionsByProject } from '@/lib/questionnaire-status-server'

export default async function AdminKundeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const user = await getAuthUser()
  if (!user) {
    redirect('/login')
  }

  const access = await getCallerAccess()
  const canDelete = rolesHaveCapability(access?.roles, 'customers.delete')
  const canWriteBrandKit = rolesHaveCapability(access?.roles, 'brandKit.write')

  const [withMetricool, isStaff, { data: projects }, numberedCompanies] = await Promise.all([
    supabase
      .from('companies')
      .select('id, name, branche, kundennummer, metricool_blog_id')
      .eq('id', id)
      .single(),
    userIsAwgStaff(supabase, user.id),
    supabase
      .from('projects')
      .select('id, service_type, status')
      .eq('company_id', id)
      .order('created_at', { ascending: false }),
    supabase.from('companies').select('id, kundennummer'),
  ])

  const metricoolReady = !withMetricool.error || !isMissingMetricoolColumn(withMetricool.error)
  const { data: company } = metricoolReady
    ? withMetricool
    : await supabase.from('companies').select('id, name, branche, kundennummer').eq('id', id).single()

  if (!company) {
    notFound()
  }

  const questionnaireSubmitted = await loadQuestionnaireSubmissionsByProject(
    supabase,
    (projects ?? []).map((project) => project.id),
  )

  const metricoolBlogId =
    metricoolReady && 'metricool_blog_id' in company && typeof company.metricool_blog_id === 'string'
      ? company.metricool_blog_id
      : null

  return (
    <div className="mx-auto max-w-2xl p-8">
      <Link href="/admin/kunden" className="text-sm text-white/60 underline">
        ← Zurück zu Kunden
      </Link>
      <div className="mb-1 mt-4 flex items-start justify-between gap-2">
        <h1 className="text-2xl font-light">{company.name}</h1>
        {canDelete ? <DeleteCompanyButton companyId={company.id} companyName={company.name} /> : null}
      </div>
      {company.branche && <p className="mb-1 text-sm text-white/60">{company.branche}</p>}
      <div className="mb-4">
        <KundennummerEditor companyId={company.id} initialValue={company.kundennummer} />
        {duplicateKundennummerHint(
          company.kundennummer,
          (numberedCompanies.data ?? []) as { id: string; kundennummer: string | null }[],
          company.id,
        ) ? (
          <p className="mt-2 text-xs text-[var(--muted)]">
            {duplicateKundennummerHint(
              company.kundennummer,
              (numberedCompanies.data ?? []) as { id: string; kundennummer: string | null }[],
              company.id,
            )}
          </p>
        ) : null}
      </div>
      <MetricoolBrandEditor
        companyId={company.id}
        initialBlogId={metricoolBlogId}
        schemaReady={metricoolReady && !withMetricool.error}
      />
      {isStaff && (
        <div className="mb-6">
          <ViewAsStartForm target="company" companyId={company.id} />
        </div>
      )}
      {canWriteBrandKit ? (
        <Link
          href={`/admin/kunden/${company.id}/brand-kit`}
          className="mb-6 inline-flex min-h-11 items-center rounded-full border border-[var(--hairline)] px-4 text-sm font-medium text-white"
        >
          Brand-Kit öffnen
        </Link>
      ) : null}
      {isStaff ? (
        <div className="mb-6">
          <Link
            href="/chat"
            className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--hairline)] px-4 text-sm font-medium text-white"
          >
            Chat öffnen
            <ChatUnreadBadge companyId={company.id} />
          </Link>
          <CompanyChatAssignees companyId={company.id} canEdit={access?.staffRole === 'awg_admin'} />
        </div>
      ) : null}

      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-medium">Projekte</h2>
        <Link
          href={`/admin/projekte/neu?company=${company.id}`}
          className="rounded-full bg-[var(--field)] px-3 py-1.5 text-sm font-medium text-white transition active:scale-95 active:brightness-90"
        >
          + Projekt hinzufügen
        </Link>
      </div>
      {!projects || projects.length === 0 ? (
        <p className="text-sm text-white/60">Noch keine Projekte für diesen Kunden.</p>
      ) : (
        <ul className="space-y-2">
          {projects.map((p) => (
            <li key={p.id} className="rounded-2xl bg-[var(--card)] p-4 text-sm">
              <Link
                href={`/admin/projekte/${p.id}`}
                className="block transition active:scale-[0.98] hover:brightness-110 active:brightness-95"
              >
                <p className="font-medium">{SERVICE_LABELS[p.service_type] ?? p.service_type}</p>
                <p className="text-white/60">{PROJECT_STATUS_LABELS[p.status] ?? p.status}</p>
              </Link>
              {isStaff ? (
                questionnaireSubmitted[p.id] ? (
                  <QuestionnaireUnlockButton
                    projectId={p.id}
                    projectLabel={SERVICE_LABELS[p.service_type] ?? p.service_type}
                  />
                ) : (
                  <p className="mt-2 text-xs text-[var(--muted)]">Fragebogen noch nicht abgeschickt.</p>
                )
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
