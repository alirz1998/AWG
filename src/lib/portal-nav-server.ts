import { createClient } from '@/lib/supabase/server'
import { userCanAccessContentKalender } from '@/lib/content-kalender-access-server'
import { buildPortalNav, type PortalNav } from '@/lib/portal-nav'
import { getActiveViewAs, getStaffShell, userIsAwgStaff } from '@/lib/view-as-server'

type RoleProject = {
  id: string
  service_type: string
  companies: { id: string; kundennummer: string | null } | { id: string; kundennummer: string | null }[] | null
}

export async function getPortalNav(): Promise<PortalNav | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const staff = await userIsAwgStaff(supabase, user.id)
  const viewAs = staff ? await getActiveViewAs(supabase) : null
  const showContentKalender = await userCanAccessContentKalender(supabase)

  if (staff && !viewAs) {
    return buildPortalNav({ mode: 'staff', showContentKalender: true })
  }

  if (viewAs) {
    const project = viewAs.projects[0]
    return buildPortalNav({
      mode: 'customer',
      showContentKalender,
      kundennummer: viewAs.kundennummer,
      projectId: project?.id ?? null,
      serviceType: project?.service_type ?? null,
      companyId: viewAs.companyId,
    })
  }

  const { data: roles } = await supabase
    .from('user_project_roles')
    .select('role, project_id, projects(id, service_type, companies(id, kundennummer))')

  const isBuchhaltung = (roles ?? []).some((role) => role.role === 'buchhaltung')
  const projectRoles = (roles ?? []).filter((role) => role.project_id)

  if (isBuchhaltung && projectRoles.length === 0) {
    return buildPortalNav({ mode: 'buchhaltung', showContentKalender: false })
  }

  const first = projectRoles[0]
  const project = unwrapProject(first?.projects)
  const company = unwrapCompany(project?.companies ?? null)

  return buildPortalNav({
    mode: 'customer',
    showContentKalender,
    kundennummer: company?.kundennummer ?? null,
    projectId: project?.id ?? first?.project_id ?? null,
    serviceType: project?.service_type ?? null,
    companyId: company?.id ?? null,
  })
}

export async function getAppShell() {
  const [shell, nav] = await Promise.all([getStaffShell(), getPortalNav()])
  return { shell, nav }
}

function unwrapProject(value: unknown): RoleProject | null {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== 'object') return null
  return row as RoleProject
}

function unwrapCompany(
  value: RoleProject['companies'],
): { id: string; kundennummer: string | null } | null {
  const row = Array.isArray(value) ? value[0] : value
  if (!row || typeof row !== 'object') return null
  return row
}
