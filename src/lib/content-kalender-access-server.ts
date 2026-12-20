import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getAuthUser, getUserProjectRoles, unwrapOne } from '@/lib/auth-session'
import { canAccessContentKalender, type ContentKalenderProject } from '@/lib/content-kalender-access'
import {
  isAwgInternalMetricoolBrand,
  metricoolClientBrandsEnabled,
} from '@/lib/metricool-client-brands'
import { getActiveViewAs, userIsAwgStaff } from '@/lib/view-as-server'
import { rolesHaveCapability } from '@/lib/permissions'

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

const loadContentKalenderAccess = cache(async (): Promise<boolean> => {
  const user = await getAuthUser()
  if (!user) return false

  const client = await createClient()
  const staff = await userIsAwgStaff(client, user.id)
  const viewAs = staff ? await getActiveViewAs(client) : null
  const roles = await getUserProjectRoles()
  if (!staff && !rolesHaveCapability(roles, 'contentCalendar')) return false

  if (staff && !viewAs) return true
  if (viewAs?.mode === 'demo') return true

  if (viewAs?.mode === 'company') {
    const blogId = await loadCompanyBlogId(client, viewAs.companyId)
    if (!metricoolClientBrandsEnabled()) return isAwgInternalMetricoolBrand(blogId)
    return canAccessContentKalender({
      staffAdmin: false,
      demoPreview: false,
      projects: viewAs.projects,
      metricoolBlogIds: [blogId],
    })
  }

  // Externe Kundenkonten sehen den Content-Kalender erst nach Metricool-Freigabe.
  if (!metricoolClientBrandsEnabled()) return false

  const loaded = await loadCustomerAccessRows()
  return canAccessContentKalender({
    staffAdmin: false,
    demoPreview: false,
    projects: loaded.projects,
    metricoolBlogIds: loaded.metricoolBlogIds,
  })
})

export async function userCanAccessContentKalender(
  supabase?: SupabaseServerClient,
): Promise<boolean> {
  void supabase
  return loadContentKalenderAccess()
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

async function loadCustomerAccessRows(): Promise<{
  projects: ContentKalenderProject[]
  metricoolBlogIds: Array<string | null>
}> {
  const rows = await getUserProjectRoles()
  const projects: ContentKalenderProject[] = []
  const metricoolBlogIds: Array<string | null> = []

  for (const role of rows) {
    const project = unwrapOne(role.projects)
    if (!project) continue
    if (project.service_type) projects.push({ service_type: project.service_type, status: project.status })
    const company = unwrapOne(project.companies)
    const blog = typeof company?.metricool_blog_id === 'string' ? company.metricool_blog_id : null
    metricoolBlogIds.push(blog)
  }

  return { projects, metricoolBlogIds }
}
