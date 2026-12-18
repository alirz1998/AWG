import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { DEMO_COMPANY_ID, DEMO_COMPANY_NAME, getDemoProjects } from '@/lib/demo-customer'
import { parseViewAsCookie, VIEW_AS_COOKIE, type PortalProject, type ViewAsState, type ViewAsTarget } from '@/lib/view-as'

export type StaffCompanyOption = { id: string; name: string; linked: boolean }

export type StaffShell = {
  viewAs: ViewAsState | null
  companies: StaffCompanyOption[]
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

type CompanyRelation = { name?: string | null; kundennummer?: string | null } | null

export async function userIsAwgStaff(supabase: SupabaseServerClient, userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('user_project_roles')
    .select('role')
    .eq('user_id', userId)
    .in('role', ['awg_admin', 'awg_team'])
    .limit(1)

  if (error) return false
  return (data ?? []).length > 0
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
  const { data: company } = await supabase
    .from('companies')
    .select('id, name, branche, kundennummer')
    .eq('id', companyId)
    .maybeSingle()

  if (!company) return null

  const { data: projectRows } = await supabase
    .from('projects')
    .select('id, service_type, status, companies(name, kundennummer)')
    .eq('company_id', company.id)
    .order('created_at', { ascending: true })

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

async function readViewAsTarget() {
  const cookieStore = await cookies()
  return parseViewAsCookie(cookieStore.get(VIEW_AS_COOKIE)?.value)
}

// Das Cookie wirkt nur, wenn der eingeloggte Nutzer serverseitig AWG-Staff ist.
// Für alle anderen wird es ignoriert, auch wenn es im Browser liegt.
export async function getActiveViewAs(supabase?: SupabaseServerClient): Promise<ViewAsState | null> {
  const target = await readViewAsTarget()
  if (!target) return null

  const client = supabase ?? (await createClient())
  const {
    data: { user },
  } = await client.auth.getUser()
  if (!user) return null
  if (!(await userIsAwgStaff(client, user.id))) return null

  return resolveViewAs(client, target)
}

export async function getStaffShell(): Promise<StaffShell | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  if (!(await userIsAwgStaff(supabase, user.id))) return null

  const target = await readViewAsTarget()
  const [companies, viewAs] = await Promise.all([
    loadStaffCompanies(supabase),
    target ? resolveViewAs(supabase, target) : Promise.resolve(null),
  ])

  return { viewAs, companies }
}

async function loadStaffCompanies(supabase: SupabaseServerClient): Promise<StaffCompanyOption[]> {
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
}
