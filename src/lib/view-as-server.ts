import { cache } from 'react'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { getAuthUser, getUserProjectRoles } from '@/lib/auth-session'
import { rolesIndicateStaff } from '@/lib/portal-shell-resolve'
import { DEMO_COMPANY_ID, DEMO_COMPANY_NAME, getDemoProjects } from '@/lib/demo-customer'
import { parseViewAsCookie, VIEW_AS_COOKIE, type PortalProject, type ViewAsState, type ViewAsTarget } from '@/lib/view-as'

export type StaffCompanyOption = { id: string; name: string; linked: boolean }

export type StaffShell = {
  viewAs: ViewAsState | null
  companies: StaffCompanyOption[]
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

type CompanyRelation = { name?: string | null; kundennummer?: string | null } | null

async function queryIsAwgStaff(userId: string): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('user_project_roles')
    .select('role')
    .eq('user_id', userId)
    .in('role', ['awg_admin', 'awg_team'])
    .limit(1)

  if (!error) return (data ?? []).length > 0

  const rpc = await supabase.rpc('is_awg_staff')
  if (!rpc.error) return rpc.data === true
  throw error
}

const loadIsAwgStaff = cache(async (userId: string): Promise<boolean> => {
  try {
    return await queryIsAwgStaff(userId)
  } catch {
    try {
      return await queryIsAwgStaff(userId)
    } catch {
      return false
    }
  }
})

export async function userIsAwgStaff(supabase: SupabaseServerClient, userId: string): Promise<boolean> {
  void supabase
  return loadIsAwgStaff(userId)
}

function companyFromRelation(value: unknown): CompanyRelation {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== 'object') return null
  return row as CompanyRelation
}

function demoState(): ViewAsState {
  return {
    mode: 'demo',
    readOnly: true,
    companyId: DEMO_COMPANY_ID,
    companyName: DEMO_COMPANY_NAME,
    branche: 'Tischlerei',
    kundennummer: 'K-24018',
    bannerLabel: `${DEMO_COMPANY_NAME} (Demo)`,
    projects: getDemoProjects(),
  }
}

async function companyState(supabase: SupabaseServerClient, companyId: string): Promise<ViewAsState | null> {
  const [{ data: company }, { data: projectRows }] = await Promise.all([
    supabase
      .from('companies')
      .select('id, name, branche, kundennummer')
      .eq('id', companyId)
      .maybeSingle(),
    supabase
      .from('projects')
      .select('id, service_type, status, companies(name, kundennummer)')
      .eq('company_id', companyId)
      .order('created_at', { ascending: true }),
  ])

  if (!company) return null

  const projects: PortalProject[] = (projectRows ?? []).map((row) => {
    const related = companyFromRelation(row.companies)
    return {
      id: row.id,
      service_type: row.service_type,
      status: row.status,
      companyName: related?.name || company.name,
      kundennummer: related?.kundennummer ?? company.kundennummer,
    }
  })

  return {
    mode: 'company',
    readOnly: true,
    companyId: company.id,
    companyName: company.name,
    branche: company.branche,
    kundennummer: company.kundennummer,
    bannerLabel: `${company.name} (Nur Lesen)`,
    projects,
  }
}

async function resolveViewAs(supabase: SupabaseServerClient, target: ViewAsTarget): Promise<ViewAsState | null> {
  if (target.mode === 'demo') return demoState()
  return companyState(supabase, target.companyId)
}

const readViewAsTarget = cache(async () => {
  const cookieStore = await cookies()
  return parseViewAsCookie(cookieStore.get(VIEW_AS_COOKIE)?.value)
})

const loadActiveViewAs = cache(async (): Promise<ViewAsState | null> => {
  const target = await readViewAsTarget()
  if (!target) return null

  const user = await getAuthUser()
  if (!user) return null
  if (!(await loadIsAwgStaff(user.id)) && !rolesIndicateStaff(await getUserProjectRoles())) return null

  const client = await createClient()
  return resolveViewAs(client, target)
})

// Das Cookie wirkt nur, wenn der eingeloggte Nutzer serverseitig AWG-Staff ist.
// Für alle anderen wird es ignoriert, auch wenn es im Browser liegt.
export async function getActiveViewAs(supabase?: SupabaseServerClient): Promise<ViewAsState | null> {
  void supabase
  return loadActiveViewAs()
}

export const getStaffShell = cache(async (): Promise<StaffShell | null> => {
  const user = await getAuthUser()
  if (!user) return null
  if (!(await loadIsAwgStaff(user.id)) && !rolesIndicateStaff(await getUserProjectRoles())) return null

  const supabase = await createClient()
  const target = await readViewAsTarget()
  const [companies, viewAs] = await Promise.all([
    loadStaffCompanies(supabase),
    target ? resolveViewAs(supabase, target) : Promise.resolve(null),
  ])

  return { viewAs, companies }
})

const loadStaffCompanies = cache(async (supabase: SupabaseServerClient): Promise<StaffCompanyOption[]> => {
  const withBlog = await supabase
    .from('companies')
    .select('id, name, metricool_blog_id')
    .order('name', { ascending: true })

  const missingColumn = (withBlog.error?.message ?? '').toLowerCase().includes('metricool_blog_id')
  if (missingColumn) {
    const plain = await supabase.from('companies').select('id, name').order('name', { ascending: true })
    return (plain.data ?? []).map((company) => ({ id: company.id, name: company.name, linked: false }))
  }

  return (withBlog.data ?? []).map((company) => ({
    id: company.id,
    name: company.name,
    linked: typeof company.metricool_blog_id === 'string' && company.metricool_blog_id.trim().length > 0,
  }))
})
