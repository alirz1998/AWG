import { createClient } from '@/lib/supabase/server'
import { DEMO_COMPANY_NAME, getDemoCalendarPosts } from '@/lib/demo-customer'
import { getMetricoolScheduledPosts } from '@/lib/metricool'
import { getActiveViewAs } from '@/lib/view-as-server'
import { isValidMonth, monthBounds, postFallsInMonth, viennaMonthKey } from '@/lib/metricool-model'
import {
  emptyCalendarPayload,
  type ContentCalendarPayload,
} from '@/lib/content-kalender-types'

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

export function isMissingMetricoolColumn(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false
  return (error.message ?? '').toLowerCase().includes('metricool_blog_id')
}

export async function ensureSignedIn(): Promise<boolean> {
  const supabase = await supabaseOrNull()
  if (!supabase) return false
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    return Boolean(user)
  } catch {
    return false
  }
}

export async function requireMetricoolStaff(): Promise<{ ok: true } | { ok: false; status: 401 | 403 }> {
  const supabase = await supabaseOrNull()
  if (!supabase) return { ok: false, status: 401 }
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, status: 401 }
  const staff = await userIsStaff(supabase)
  if (!staff) return { ok: false, status: 403 }
  return { ok: true }
}

export async function loadContentCalendar(input: {
  month: string
  companyId?: string | null
  refresh?: boolean
}): Promise<ContentCalendarLoad> {
  const supabase = await supabaseOrNull()
  if (!supabase) return { unauthorized: true }
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { unauthorized: true }

  const isStaff = await userIsStaff(supabase)
  const payload = emptyCalendarPayload(input.month, isStaff)
  const viewAs = isStaff ? await getActiveViewAs(supabase) : null
  const requested = input.companyId && UUID.test(input.companyId) ? input.companyId : null

  if (viewAs?.mode === 'demo' && !requested) {
    payload.demo = true
    payload.configured = true
    payload.linked = true
    payload.selectedCompanyId = viewAs.companyId
    payload.selectedCompanyName = viewAs.companyName || DEMO_COMPANY_NAME
    payload.posts = getDemoCalendarPosts(input.month)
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
    } else if (loaded.companies.length === 1) {
      selected = loaded.companies[0]
    } else {
      payload.needsCompany = true
      return { unauthorized: false, payload }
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
  const range = monthBounds(input.month)
  const postsResult = await getMetricoolScheduledPosts(blogId, range.start, range.end, {
    refresh: input.refresh === true,
  })
  if (!postsResult.configured) {
    payload.configured = false
    return { unauthorized: false, payload }
  }

  payload.configured = true
  payload.refreshLimited = postsResult.refreshLimited
  payload.quotaLimited = postsResult.quotaLimited
  payload.fromCache = postsResult.fromCache

  if (postsResult.error === 'invalid_blog_id') {
    if (isStaff) {
      payload.error =
        'Die hinterlegte Metricool-Blog-ID ist ungültig. Bitte in der Kundenverwaltung korrigieren.'
    } else {
      payload.linked = false
    }
    return { unauthorized: false, payload }
  }

  payload.posts = postsResult.posts.filter((post) => postFallsInMonth(post, input.month))
  payload.error = postsResult.error ?? null
  return { unauthorized: false, payload }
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

async function userIsStaff(supabase: SupabaseServer): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_awg_staff')
  if (!error && data === true) return true
  if (!error && data === false) return false
  const { data: roles } = await supabase
    .from('user_project_roles')
    .select('role')
    .in('role', ['awg_admin', 'awg_team'])
    .limit(1)
  return Array.isArray(roles) && roles.length > 0
}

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

function unwrapOne(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return isRecord(value[0]) ? value[0] : null
  return isRecord(value) ? value : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
