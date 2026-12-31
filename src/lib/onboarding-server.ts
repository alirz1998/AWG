import { cache } from 'react'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { getAuthUser, getUserProjectRoles, unwrapOne } from '@/lib/auth-session'
import { getActiveViewAs } from '@/lib/view-as-server'
import { userCanAccessContentKalender } from '@/lib/content-kalender-access-server'
import { DOC_TYPE_LABELS } from '@/lib/labels'
import {
  filterDocumentsByRole,
  primaryCustomerRole,
  primaryStaffRole,
} from '@/lib/permissions'
import {
  applyOnboardingAction,
  canRestartTour,
  customerTourSteps,
  initialStepForKind,
  isTeamOnboardingRole,
  missingOnboardingSchema,
  pathAllowedDuringOnboarding,
  resolveFirstTask,
  shouldForceOnboarding,
  teamTourSteps,
  type FirstTask,
  type OnboardingKind,
  type OnboardingRecord,
  type TourStep,
} from '@/lib/onboarding'
import { formatKundennummerFromDate } from '@/lib/kundennummer'

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

export type OnboardingView = {
  available: boolean
  record: OnboardingRecord | null
  force: boolean
  kind: OnboardingKind | null
  steps: TourStep[]
  firstTask: FirstTask | null
  profile: {
    firstName: string
    lastName: string
    companyName: string
    contactFirstName: string
    contactLastName: string
    logoUrl: string | null
    kundennummer: string | null
  } | null
}

const EMPTY_VIEW: OnboardingView = {
  available: false,
  record: null,
  force: false,
  kind: null,
  steps: [],
  firstTask: null,
  profile: null,
}

function asRecord(row: Record<string, unknown> | null): OnboardingRecord | null {
  if (!row) return null
  const kind = row.kind === 'team' ? 'team' : row.kind === 'customer' ? 'customer' : null
  const status = row.status
  const step = row.step
  if (!kind) return null
  if (status !== 'pending' && status !== 'in_progress' && status !== 'done' && status !== 'skipped') return null
  if (step !== 'profile' && step !== 'tour' && step !== 'first_task' && step !== 'done') return null
  return {
    user_id: String(row.user_id),
    kind,
    company_id: typeof row.company_id === 'string' ? row.company_id : null,
    status,
    step,
    tour_index: typeof row.tour_index === 'number' ? row.tour_index : 0,
  }
}

async function readUserOnboarding(
  supabase: SupabaseServerClient,
  userId: string,
): Promise<{ available: boolean; record: OnboardingRecord | null }> {
  const query = await supabase
    .from('user_onboarding')
    .select('user_id, kind, company_id, status, step, tour_index')
    .eq('user_id', userId)
    .maybeSingle()

  if (query.error) {
    if (missingOnboardingSchema(query.error)) return { available: false, record: null }
    return { available: false, record: null }
  }
  return { available: true, record: asRecord((query.data as Record<string, unknown> | null) ?? null) }
}

export async function startOnboardingAfterInvite(input: {
  userId: string
  role: string
  companyId: string | null
  projectId: string | null
}): Promise<void> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return

  try {
    const admin = createServiceClient()
    const team = isTeamOnboardingRole(input.role) && !input.projectId
    const customer = Boolean(input.projectId && input.companyId)
    if (!team && !customer) return

    const existing = await admin.from('user_onboarding').select('user_id').eq('user_id', input.userId).maybeSingle()
    if (existing.error) {
      if (missingOnboardingSchema(existing.error)) return
      return
    }
    if (existing.data) return

    if (customer && input.companyId) {
      const members = await admin
        .from('user_project_roles')
        .select('user_id, projects!inner(company_id)')
        .eq('projects.company_id', input.companyId)
      const otherMembers = new Set(
        ((members.data ?? []) as { user_id: string }[])
          .map((row) => row.user_id)
          .filter((id) => id !== input.userId),
      )
      if (otherMembers.size === 0) {
        const companyRow = await admin.from('company_onboarding').upsert({ company_id: input.companyId }).select('company_id')
        if (companyRow.error && missingOnboardingSchema(companyRow.error)) return
      }
    }

    const kind: OnboardingKind = team ? 'team' : 'customer'
    const inserted = await admin.from('user_onboarding').insert({
      user_id: input.userId,
      kind,
      company_id: team ? null : input.companyId,
      status: 'pending',
      step: initialStepForKind(kind),
      tour_index: 0,
    })
    if (inserted.error && missingOnboardingSchema(inserted.error)) return
  } catch {
    // Ohne Migration oder Service-Key bleibt der Login unverändert.
  }
}

export async function assignKundennummerOnFirstLogin(companyId: string | null): Promise<string | null> {
  if (!companyId) return null
  try {
    const supabase = await createClient()
    const rpc = await supabase.rpc('assign_company_kundennummer', { p_company_id: companyId })
    if (!rpc.error && typeof rpc.data === 'string') return rpc.data
    if (rpc.error && missingOnboardingSchema(rpc.error)) return null

    const company = await supabase.from('companies').select('kundennummer').eq('id', companyId).maybeSingle()
    return (company.data?.kundennummer as string | null) ?? null
  } catch {
    return null
  }
}

async function loadCustomerContext(companyId: string | null) {
  const supabase = await createClient()
  const roles = await getUserProjectRoles()
  const projectRole = roles.find((row) => row.project_id)
  const project = unwrapOne(projectRole?.projects)
  const company = unwrapOne(project?.companies)
  const resolvedCompanyId = companyId ?? company?.id ?? null
  const showContentKalender = await userCanAccessContentKalender(supabase)
  return {
    supabase,
    roles,
    projectId: projectRole?.project_id ?? project?.id ?? null,
    companyId: resolvedCompanyId,
    companyName: company?.name ?? '',
    kundennummer: company?.kundennummer ?? null,
    serviceType: project?.service_type ?? null,
    showContentKalender,
    customerRole: primaryCustomerRole(roles),
  }
}

export const getOnboardingView = cache(async (): Promise<OnboardingView> => {
  const user = await getAuthUser()
  if (!user) return EMPTY_VIEW

  const viewAs = await getActiveViewAs()
  if (viewAs) return EMPTY_VIEW

  const supabase = await createClient()
  const loaded = await readUserOnboarding(supabase, user.id)
  if (!loaded.available) return EMPTY_VIEW

  const roles = await getUserProjectRoles()
  const staffRole = primaryStaffRole(roles)
  const record = loaded.record

  if (!record) {
    return { ...EMPTY_VIEW, available: true }
  }

  if (record.kind === 'team') {
    const steps = teamTourSteps({ staffRole })
    return {
      available: true,
      record,
      force: shouldForceOnboarding(record),
      kind: 'team',
      steps,
      firstTask: null,
      profile: null,
    }
  }

  const context = await loadCustomerContext(record.company_id)
  if (shouldForceOnboarding(record) && record.company_id) {
    await assignKundennummerOnFirstLogin(record.company_id)
  }

  const company = record.company_id
    ? await supabase.from('companies').select('id, name, kundennummer, logo_path').eq('id', record.company_id).maybeSingle()
    : { data: null, error: null }

  const companyName =
    (!company.error && company.data && typeof company.data.name === 'string' ? company.data.name : null) ??
    context.companyName
  const kundennummer =
    (!company.error && company.data && typeof company.data.kundennummer === 'string'
      ? company.data.kundennummer
      : null) ?? context.kundennummer
  const logoPath =
    !company.error && company.data && typeof company.data.logo_path === 'string' ? company.data.logo_path : null

  let logoUrl: string | null = null
  if (logoPath) {
    const signed = await supabase.storage.from('documents').createSignedUrl(logoPath, 60 * 10)
    logoUrl = signed.data?.signedUrl ?? null
  }

  const profileRow = record.company_id
    ? await supabase
        .from('company_onboarding')
        .select('contact_first_name, contact_last_name, logo_path')
        .eq('company_id', record.company_id)
        .maybeSingle()
    : { data: null }

  const firstName = typeof user.user_metadata?.vorname === 'string' ? user.user_metadata.vorname : ''
  const lastName = typeof user.user_metadata?.nachname === 'string' ? user.user_metadata.nachname : ''
  const steps = customerTourSteps({
    role: context.customerRole,
    projectId: context.projectId,
    companyId: context.companyId,
    serviceType: context.serviceType,
    showContentKalender: context.showContentKalender,
  })

  let firstTask: FirstTask | null = null
  if (record.step === 'first_task' || record.step === 'done') {
    firstTask = await loadFirstTask(supabase, context.projectId, context.customerRole)
  }

  return {
    available: true,
    record,
    force: shouldForceOnboarding(record),
    kind: 'customer',
    steps,
    firstTask,
    profile: {
      firstName,
      lastName,
      companyName,
      contactFirstName:
        (typeof profileRow.data?.contact_first_name === 'string' && profileRow.data.contact_first_name) || firstName,
      contactLastName:
        (typeof profileRow.data?.contact_last_name === 'string' && profileRow.data.contact_last_name) || lastName,
      logoUrl,
      kundennummer,
    },
  }
})

async function loadFirstTask(
  supabase: SupabaseServerClient,
  projectId: string | null,
  role: string | null,
): Promise<FirstTask> {
  if (!projectId) {
    return resolveFirstTask({ role, projectId, document: null, meeting: null })
  }

  const [{ data: documents }, { data: meeting }] = await Promise.all([
    supabase
      .from('documents')
      .select('id, doc_type, uploaded_at')
      .eq('project_id', projectId)
      .order('uploaded_at', { ascending: true })
      .limit(12),
    supabase
      .from('meetings')
      .select('id, title, meeting_date')
      .eq('project_id', projectId)
      .order('meeting_date', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ])

  const visible = filterDocumentsByRole(
    ((documents as { id: string; doc_type: string }[] | null) ?? []),
    role,
  )
  const firstDoc = visible[0]
    ? { id: visible[0].id, label: DOC_TYPE_LABELS[visible[0].doc_type] ?? 'Dokument' }
    : null
  const firstMeeting =
    meeting && typeof meeting.id === 'string'
      ? { id: meeting.id, title: typeof meeting.title === 'string' ? meeting.title : 'Meeting' }
      : null

  return resolveFirstTask({
    role,
    projectId,
    document: firstDoc,
    meeting: firstMeeting,
  })
}

export async function enforceOnboardingGate(): Promise<void> {
  const view = await getOnboardingView()
  if (!view.available || !view.force || !view.record) return

  const headerStore = await headers()
  const pathname = headerStore.get('x-pathname') ?? ''
  if (!pathname || pathname.startsWith('/api/')) return
  if (pathAllowedDuringOnboarding(pathname, view.record, view.steps)) return

  const { redirect } = await import('next/navigation')
  redirect('/onboarding')
}

export async function saveOnboardingProgress(action: 'advance' | 'back' | 'skip' | 'restart' | 'resume'): Promise<
  { ok: true; record: OnboardingRecord } | { ok: false; error: string; status: number }
> {
  const user = await getAuthUser()
  if (!user) return { ok: false, error: 'Nicht angemeldet.', status: 401 }

  const supabase = await createClient()
  const loaded = await readUserOnboarding(supabase, user.id)
  if (!loaded.available) return { ok: false, error: 'Onboarding ist hier noch nicht eingerichtet.', status: 503 }

  const roles = await getUserProjectRoles()
  let record = loaded.record

  if (action === 'restart') {
    if (!canRestartTour(roles)) return { ok: false, error: 'Keine Berechtigung.', status: 403 }
    const staffRole = primaryStaffRole(roles)
    const kind: OnboardingKind = isTeamOnboardingRole(staffRole) ? 'team' : 'customer'
    if (!record) {
      const project = unwrapOne(roles.find((row) => row.project_id)?.projects)
      const company = unwrapOne(project?.companies)
      const resolvedCompanyId = company?.id ?? null
      if (kind === 'customer' && !resolvedCompanyId) {
        return { ok: false, error: 'Keine Firma gefunden.', status: 400 }
      }
      const inserted = await supabase
        .from('user_onboarding')
        .insert({
          user_id: user.id,
          kind,
          company_id: kind === 'team' ? null : resolvedCompanyId,
          status: 'in_progress',
          step: 'tour',
          tour_index: 0,
        })
        .select('user_id, kind, company_id, status, step, tour_index')
        .maybeSingle()
      if (inserted.error || !inserted.data) {
        return { ok: false, error: 'Die Tour konnte nicht gestartet werden.', status: 500 }
      }
      record = asRecord(inserted.data as Record<string, unknown>)
      if (!record) return { ok: false, error: 'Die Tour konnte nicht gestartet werden.', status: 500 }
      return { ok: true, record }
    }
  }

  if (!record) return { ok: false, error: 'Kein Onboarding offen.', status: 404 }

  const view = await getOnboardingView()
  const next = applyOnboardingAction(record, action, view.steps.length || 1)
  const finished = next.status === 'done' || next.status === 'skipped'
  const updated = await supabase
    .from('user_onboarding')
    .update({
      status: next.status,
      step: next.step,
      tour_index: next.tour_index,
      finished_at: finished ? new Date().toISOString() : null,
    })
    .eq('user_id', user.id)
    .select('user_id, kind, company_id, status, step, tour_index')
    .maybeSingle()

  if (updated.error || !updated.data) {
    return { ok: false, error: 'Der Fortschritt konnte nicht gespeichert werden.', status: 500 }
  }
  const saved = asRecord(updated.data as Record<string, unknown>)
  if (!saved) return { ok: false, error: 'Der Fortschritt konnte nicht gespeichert werden.', status: 500 }
  return { ok: true, record: saved }
}

export function fallbackKundennummer(now = new Date()): string {
  return formatKundennummerFromDate(now)
}
