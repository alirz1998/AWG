import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getAuthUser } from '@/lib/auth-session'
import { DEMO_COMPANY_NAME, getDemoCalendarPosts } from '@/lib/demo-customer'
import { getMetricoolScheduledPosts, type MetricoolPostsResult } from '@/lib/metricool'
import { getActiveViewAs } from '@/lib/view-as-server'
import { userCanAccessContentKalender } from '@/lib/content-kalender-access-server'
import {
  isAwgInternalMetricoolBrand,
  metricoolBrandFetchAllowed,
  metricoolClientBrandsEnabled,
} from '@/lib/metricool-client-brands'
import {
  isValidDateKey,
  isValidMonth,
  monthBounds,
  postFallsInDateRange,
  postFallsInMonth,
  shiftDateKey,
  viennaMonthKey,
  weekMondayKey,
  weekMonthKeys,
  applyPublicationClockToAll,
  type MetricoolPost,
} from '@/lib/metricool-model'
import {
  emptyCalendarPayload,
  type ApprovalStatus,
  type ContentApproval,
  type ContentCalendarPayload,
} from '@/lib/content-kalender-types'
import {
  approvalFromRow,
  displayNameFromUser,
  isApprovalStatus,
  isMissingApprovalsTable,
  type ApprovalWrite,
} from '@/lib/content-approvals'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type CompanyRow = {
  id: string
  name: string
  metricool_blog_id: string | null
}

export type ContentCalendarLoad =
  | { unauthorized: true }
  | { unauthorized: false; payload: ContentCalendarPayload }

export function parseMonthParam(value: string | null | undefined): { ok: true; month: string } | { ok: false } {
  if (!value) return { ok: true, month: viennaMonthKey() }
  if (!isValidMonth(value)) return { ok: false }
  return { ok: true, month: value }
}

export function parseWeekParam(
  value: string | null | undefined,
): { ok: true; monday: string | null } | { ok: false } {
  if (!value) return { ok: true, monday: null }
  if (!isValidDateKey(value)) return { ok: false }
  return { ok: true, monday: weekMondayKey(value) }
}

export function isMissingMetricoolColumn(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false
  return (error.message ?? '').toLowerCase().includes('metricool_blog_id')
}

export async function ensureSignedIn(): Promise<boolean> {
  return Boolean(await getAuthUser())
}

export async function requireMetricoolStaff(): Promise<{ ok: true } | { ok: false; status: 401 | 403 }> {
  const user = await getAuthUser()
  if (!user) return { ok: false, status: 401 }
  const supabase = await supabaseOrNull()
  if (!supabase) return { ok: false, status: 401 }
  const staff = await userIsStaff(supabase)
  if (!staff) return { ok: false, status: 403 }
  return { ok: true }
}

export async function loadContentCalendar(input: {
  month: string
  companyId?: string | null
  refresh?: boolean
  weekMonday?: string | null
}): Promise<ContentCalendarLoad> {
  const supabase = await supabaseOrNull()
  if (!supabase) return { unauthorized: true }
  const user = await getAuthUser()
  if (!user) return { unauthorized: true }

  const [isStaff, canAccess] = await Promise.all([
    userIsStaff(supabase),
    userCanAccessContentKalender(supabase),
  ])
  const month = input.weekMonday ? input.weekMonday.slice(0, 7) : input.month
  const payload = emptyCalendarPayload(month, isStaff)
  const viewAs = isStaff ? await getActiveViewAs(supabase) : null
  payload.preview = viewAs?.mode ?? null
  const requested = input.companyId && UUID.test(input.companyId) ? input.companyId : null

  if (!canAccess) {
    payload.unavailable = true
    if (!metricoolClientBrandsEnabled() && (!isStaff || viewAs?.mode === 'company')) {
      payload.clientBrandsDisabled = true
    }
    return { unauthorized: false, payload }
  }

  if (viewAs?.mode === 'demo' && !requested) {
    payload.demo = true
    payload.configured = true
    payload.linked = true
    payload.selectedCompanyId = viewAs.companyId
    payload.selectedCompanyName = viewAs.companyName || DEMO_COMPANY_NAME
    payload.posts = applyPublicationClockToAll(demoPostsForRange(month, input.weekMonday ?? null))
    payload.fromCache = true
    return { unauthorized: false, payload }
  }

  const loaded = await loadCompanies(supabase, isStaff)
  if (loaded.missingColumn) {
    payload.schemaReady = false
    return { unauthorized: false, payload }
  }
  if (loaded.error) {
    payload.error = 'Die Kundenfirmen konnten nicht geladen werden.'
    return { unauthorized: false, payload }
  }

  payload.companies = loaded.companies.map((company) => ({
    id: company.id,
    name: company.name,
    linked: Boolean(cleanBlogId(company.metricool_blog_id)),
  }))

  const preferred = requested ?? (viewAs?.mode === 'company' ? viewAs.companyId : null)
  let selected: CompanyRow | null = null
  if (isStaff) {
    if (preferred) {
      selected = loaded.companies.find((company) => company.id === preferred) ?? null
      if (!selected) {
        payload.needsCompany = true
        payload.error = 'Diese Firma wurde nicht gefunden.'
        return { unauthorized: false, payload }
      }
    } else {
      selected = metricoolClientBrandsEnabled()
        ? (loaded.companies.find((company) => cleanBlogId(company.metricool_blog_id)) ??
          loaded.companies[0] ??
          null)
        : (loaded.companies.find((company) => isAwgInternalMetricoolBrand(company.metricool_blog_id)) ??
          loaded.companies.find((company) => !cleanBlogId(company.metricool_blog_id)) ??
          loaded.companies[0] ??
          null)
    }
  } else if (requested) {
    selected = loaded.companies.find((company) => company.id === requested) ?? loaded.companies[0] ?? null
  } else {
    selected = loaded.companies[0] ?? null
  }

  if (!selected) {
    payload.needsCompany = isStaff
    return { unauthorized: false, payload }
  }

  payload.selectedCompanyId = selected.id
  payload.selectedCompanyName = selected.name
  const blogId = cleanBlogId(selected.metricool_blog_id)
  if (!blogId) {
    payload.linked = false
    return { unauthorized: false, payload }
  }

  payload.linked = true
  if (!metricoolBrandFetchAllowed(blogId)) {
    payload.clientBrandsDisabled = true
    payload.error = 'Metricool-Kundenmarken sind derzeit deaktiviert.'
    return { unauthorized: false, payload }
  }
  const [loadedPosts, approvals] = await Promise.all([
    loadMonthWindowPosts(blogId, input.weekMonday ? weekMonthKeys(input.weekMonday) : [month], {
      refresh: input.refresh === true,
    }),
    loadContentApprovals(supabase, selected.id),
  ])
  if (!loadedPosts.configured) {
    payload.configured = false
    return { unauthorized: false, payload }
  }

  payload.configured = true
  payload.refreshLimited = loadedPosts.refreshLimited
  payload.quotaLimited = loadedPosts.quotaLimited
  payload.fromCache = loadedPosts.fromCache

  if (loadedPosts.invalidBlogId) {
    if (isStaff) {
      payload.error =
        'Die hinterlegte Metricool-Blog-ID ist ungültig. Bitte in der Kundenverwaltung korrigieren.'
    } else {
      payload.linked = false
    }
    return { unauthorized: false, payload }
  }

  payload.posts = applyPublicationClockToAll(postsInView(loadedPosts.posts, month, input.weekMonday ?? null))
  payload.approvals = approvals
  payload.error = loadedPosts.error
  return { unauthorized: false, payload }
}

// Dieselben Monatsfenster wie die Monatsansicht (monthBounds). Eine Woche in
// einem Monat trifft damit denselben Cache und löst keinen zusätzlichen
// Metricool-Call aus. Über eine Monatsgrenze werden beide Monate geholt und
// nach Post-ID zusammengeführt.
async function loadMonthWindowPosts(
  blogId: string,
  months: string[],
  options: { refresh: boolean },
): Promise<
  | { configured: false }
  | {
      configured: true
      posts: MetricoolPost[]
      fromCache: boolean
      refreshLimited: boolean
      quotaLimited: boolean
      invalidBlogId: boolean
      error: string | null
    }
> {
  const results = await Promise.all(
    months.map((month) => {
      const range = monthBounds(month)
      return getMetricoolScheduledPosts(blogId, range.start, range.end, { refresh: options.refresh })
    }),
  )
  const ready = results.filter((result): result is Extract<MetricoolPostsResult, { configured: true }> => result.configured)
  if (ready.length !== results.length) return { configured: false }

  const invalidBlogId = ready.some((result) => result.error === 'invalid_blog_id')
  const error = ready.find((result) => result.error && result.error !== 'invalid_blog_id')?.error ?? null
  return {
    configured: true,
    posts: dedupePosts(ready.flatMap((result) => result.posts)),
    fromCache: ready.every((result) => result.fromCache),
    refreshLimited: ready.every((result) => result.refreshLimited),
    quotaLimited: ready.some((result) => result.quotaLimited),
    invalidBlogId,
    error,
  }
}

function postsInView(posts: MetricoolPost[], month: string, weekMonday: string | null): MetricoolPost[] {
  if (!weekMonday) return posts.filter((post) => postFallsInMonth(post, month))
  const end = shiftDateKey(weekMonday, 6)
  return posts.filter((post) => postFallsInDateRange(post, weekMonday, end))
}

function demoPostsForRange(month: string, weekMonday: string | null): MetricoolPost[] {
  if (!weekMonday) return getDemoCalendarPosts(month)
  const posts = dedupePosts(weekMonthKeys(weekMonday).flatMap((item) => getDemoCalendarPosts(item)))
  return postsInView(posts, month, weekMonday)
}

function dedupePosts(posts: MetricoolPost[]): MetricoolPost[] {
  const seen = new Set<string>()
  const unique: MetricoolPost[] = []
  for (const post of posts) {
    const key = post.id || post.uuid || ''
    if (!key || seen.has(key)) continue
    seen.add(key)
    unique.push(post)
  }
  unique.sort((a, b) => a.dateTime.localeCompare(b.dateTime) || a.id.localeCompare(b.id))
  return unique
}

export async function loadContentApprovals(
  supabase: SupabaseServer,
  companyId: string,
): Promise<Record<string, ContentApproval>> {
  const { data, error } = await supabase
    .from('content_approvals')
    .select('post_key, status, comment, updated_by_name, updated_at')
    .eq('company_id', companyId)
    .limit(500)
  if (error || !Array.isArray(data)) return {}
  const map: Record<string, ContentApproval> = {}
  for (const row of data) {
    const approval = approvalFromRow(row)
    if (approval) map[approval.postKey] = approval
  }
  return map
}

export async function saveContentApproval(
  input: ApprovalWrite,
): Promise<{ ok: true; approval: ContentApproval } | { ok: false; status: number; error: string }> {
  const supabase = await supabaseOrNull()
  if (!supabase) return { ok: false, status: 401, error: 'Nicht angemeldet.' }
  const user = await getAuthUser()
  if (!user) return { ok: false, status: 401, error: 'Nicht angemeldet.' }

  const isStaff = await userIsStaff(supabase)
  if (!(await userCanAccessContentKalender(supabase))) {
    return { ok: false, status: 403, error: 'Der Content-Kalender ist für dieses Konto nicht freigeschaltet.' }
  }
  const access = await companyAccess(supabase, input.companyId, isStaff)
  if (access === 'missing') return { ok: false, status: 404, error: 'Diese Firma wurde nicht gefunden.' }
  if (access === 'forbidden') return { ok: false, status: 403, error: 'Kein Zugriff auf diese Firma.' }
  if (access === 'error') return { ok: false, status: 500, error: 'Die Freigabe konnte nicht geprüft werden.' }

  const blogId = await loadCompanyBlogId(supabase, input.companyId)
  if (blogId && !metricoolBrandFetchAllowed(blogId)) {
    return { ok: false, status: 403, error: 'Metricool-Kundenmarken sind derzeit deaktiviert.' }
  }
  if (!isStaff && !metricoolClientBrandsEnabled()) {
    return { ok: false, status: 403, error: 'Metricool-Kundenmarken sind derzeit deaktiviert.' }
  }

  let status: ApprovalStatus | null = input.status
  if (!status) {
    const existing = await supabase
      .from('content_approvals')
      .select('status')
      .eq('company_id', input.companyId)
      .eq('post_key', input.postKey)
      .maybeSingle()
    if (existing.error) {
      if (isMissingApprovalsTable(existing.error)) {
        return { ok: false, status: 503, error: 'Die Freigabe ist noch nicht eingerichtet.' }
      }
      return { ok: false, status: 500, error: 'Die Freigabe konnte nicht gespeichert werden.' }
    }
    status = isApprovalStatus(existing.data?.status) ? existing.data.status : 'pending'
  }

  const { data, error } = await supabase
    .from('content_approvals')
    .upsert(
      {
        company_id: input.companyId,
        post_key: input.postKey,
        status,
        comment: input.comment,
        updated_by: user.id,
        updated_by_name: displayNameFromUser(user),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'company_id,post_key' },
    )
    .select('post_key, status, comment, updated_by_name, updated_at')
    .maybeSingle()

  if (error) {
    if (isMissingApprovalsTable(error)) {
      return { ok: false, status: 503, error: 'Die Freigabe ist noch nicht eingerichtet.' }
    }
    return { ok: false, status: 500, error: 'Die Freigabe konnte nicht gespeichert werden.' }
  }
  const approval = data ? approvalFromRow(data) : null
  if (!approval) return { ok: false, status: 500, error: 'Die Freigabe konnte nicht gespeichert werden.' }
  return { ok: true, approval }
}

async function companyAccess(
  supabase: SupabaseServer,
  companyId: string,
  isStaff: boolean,
): Promise<'ok' | 'missing' | 'forbidden' | 'error'> {
  if (isStaff) {
    const { data, error } = await supabase.from('companies').select('id').eq('id', companyId).maybeSingle()
    if (error) return 'error'
    return data ? 'ok' : 'missing'
  }
  const { data, error } = await supabase.from('projects').select('id').eq('company_id', companyId).limit(1)
  if (error) return 'error'
  return Array.isArray(data) && data.length > 0 ? 'ok' : 'forbidden'
}

async function supabaseOrNull(): Promise<SupabaseServer | null> {
  try {
    const supabase = await createClient()
    return supabase
  } catch {
    return null
  }
}

type SupabaseServer = Awaited<ReturnType<typeof createClient>>

const userIsStaff = cache(async (supabase: SupabaseServer): Promise<boolean> => {
  const { data, error } = await supabase.rpc('is_awg_staff')
  if (!error && data === true) return true
  if (!error && data === false) return false
  const { data: roles } = await supabase
    .from('user_project_roles')
    .select('role')
    .in('role', ['awg_admin', 'awg_team'])
    .limit(1)
  return Array.isArray(roles) && roles.length > 0
})

async function loadCompanies(
  supabase: SupabaseServer,
  isStaff: boolean,
): Promise<{ companies: CompanyRow[]; missingColumn: boolean; error: boolean }> {
  if (isStaff) {
    const { data, error } = await supabase
      .from('companies')
      .select('id, name, metricool_blog_id')
      .order('name', { ascending: true })
    if (error && isMissingMetricoolColumn(error)) return { companies: [], missingColumn: true, error: false }
    if (error) return { companies: [], missingColumn: false, error: true }
    return { companies: rowsFromList(data), missingColumn: false, error: false }
  }

  const { data, error } = await supabase
    .from('user_project_roles')
    .select('projects(companies(id, name, metricool_blog_id))')
  if (error && isMissingMetricoolColumn(error)) return { companies: [], missingColumn: true, error: false }
  if (error) return { companies: [], missingColumn: false, error: true }

  const map = new Map<string, CompanyRow>()
  for (const role of data ?? []) {
    const project = unwrapOne((role as { projects?: unknown }).projects)
    const company = project ? unwrapOne(project.companies) : null
    const row = companyRow(company)
    if (row) map.set(row.id, row)
  }
  return {
    companies: [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'de')),
    missingColumn: false,
    error: false,
  }
}

function rowsFromList(data: unknown): CompanyRow[] {
  if (!Array.isArray(data)) return []
  const rows: CompanyRow[] = []
  for (const item of data) {
    const row = companyRow(item)
    if (row) rows.push(row)
  }
  return rows
}

function companyRow(value: unknown): CompanyRow | null {
  const record = unwrapOne(value) ?? (isRecord(value) ? value : null)
  if (!record) return null
  const id = typeof record.id === 'string' ? record.id : null
  const name = typeof record.name === 'string' ? record.name : null
  if (!id || !name) return null
  const blog = typeof record.metricool_blog_id === 'string' ? record.metricool_blog_id : null
  return { id, name, metricool_blog_id: blog }
}

function cleanBlogId(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : null
}

async function loadCompanyBlogId(supabase: SupabaseServer, companyId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('companies')
    .select('metricool_blog_id')
    .eq('id', companyId)
    .maybeSingle()
  if (error || !data || !('metricool_blog_id' in data)) return null
  return typeof data.metricool_blog_id === 'string' ? cleanBlogId(data.metricool_blog_id) : null
}

function unwrapOne(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return isRecord(value[0]) ? value[0] : null
  return isRecord(value) ? value : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
