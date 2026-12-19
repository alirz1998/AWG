import { createClient } from '@/lib/supabase/server'
import { canAccessContentKalender, type ContentKalenderProject } from '@/lib/content-kalender-access'
import { getActiveViewAs, userIsAwgStaff } from '@/lib/view-as-server'

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

export async function userCanAccessContentKalender(
  supabase?: SupabaseServerClient,
): Promise<boolean> {
  const client = supabase ?? (await createClient())
  const {
    data: { user },
  } = await client.auth.getUser()
  if (!user) return false

  const staff = await userIsAwgStaff(client, user.id)
  const viewAs = staff ? await getActiveViewAs(client) : null

  if (staff && !viewAs) return true
  if (viewAs?.mode === 'demo') return true

  if (viewAs?.mode === 'company') {
    const blogId = await loadCompanyBlogId(client, viewAs.companyId)
    return canAccessContentKalender({
      staffAdmin: false,
      demoPreview: false,
      projects: viewAs.projects,
      metricoolBlogIds: [blogId],
    })
  }

  const loaded = await loadCustomerAccessRows(client)
  return canAccessContentKalender({
    staffAdmin: false,
    demoPreview: false,
    projects: loaded.projects,
    metricoolBlogIds: loaded.metricoolBlogIds,
  })
}

async function loadCompanyBlogId(
  supabase: SupabaseServerClient,
  companyId: string,
): Promise<string | null> {
  const withBlog = await supabase
    .from('companies')
    .select('metricool_blog_id')
    .eq('id', companyId)
    .maybeSingle()
  if (withBlog.error) return null
  const value = withBlog.data && 'metricool_blog_id' in withBlog.data ? withBlog.data.metricool_blog_id : null
  return typeof value === 'string' ? value : null
}

async function loadCustomerAccessRows(supabase: SupabaseServerClient): Promise<{
  projects: ContentKalenderProject[]
  metricoolBlogIds: Array<string | null>
}> {
  const withBlog = await supabase
    .from('user_project_roles')
    .select('projects(service_type, status, companies(metricool_blog_id))')

  const missingColumn = (withBlog.error?.message ?? '').toLowerCase().includes('metricool_blog_id')
  const { data } = missingColumn
    ? await supabase.from('user_project_roles').select('projects(service_type, status, companies(id))')
    : withBlog

  const projects: ContentKalenderProject[] = []
  const metricoolBlogIds: Array<string | null> = []

  for (const role of data ?? []) {
    const project = unwrapOne((role as { projects?: unknown }).projects)
    if (!project) continue
    const serviceType = typeof project.service_type === 'string' ? project.service_type : null
    const status = typeof project.status === 'string' ? project.status : ''
    if (serviceType) projects.push({ service_type: serviceType, status })
    const company = unwrapOne(project.companies)
    const blog = company && typeof company.metricool_blog_id === 'string' ? company.metricool_blog_id : null
    metricoolBlogIds.push(blog)
  }

  return { projects, metricoolBlogIds }
}

function unwrapOne(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) return isRecord(value[0]) ? value[0] : null
  return isRecord(value) ? value : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
