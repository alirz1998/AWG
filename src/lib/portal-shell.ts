import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getAuthUser, getUserProjectRoles, unwrapOne } from '@/lib/auth-session'
import { userCanAccessContentKalender } from '@/lib/content-kalender-access-server'
import { getStaffShell, userIsAwgStaff, type StaffCompanyOption } from '@/lib/view-as-server'
import type { ViewAsState } from '@/lib/view-as'

export type PortalKind = 'staff' | 'customer' | 'buchhaltung' | 'guest'

export type PortalShell = {
  kind: PortalKind
  staff: boolean
  viewAs: ViewAsState | null
  companies: StaffCompanyOption[]
  showContentKalender: boolean
  badge: string | null
  projectId: string | null
  companyId: string | null
}

const EMPTY_SHELL: PortalShell = {
  kind: 'guest',
  staff: false,
  viewAs: null,
  companies: [],
  showContentKalender: false,
  badge: null,
  projectId: null,
  companyId: null,
}

export const getPortalShell = cache(async (): Promise<PortalShell> => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return EMPTY_SHELL
  }

  const user = await getAuthUser()
  if (!user) return EMPTY_SHELL

  const supabase = await createClient()
  const [staff, showContentKalender] = await Promise.all([
    userIsAwgStaff(supabase, user.id),
    userCanAccessContentKalender(supabase),
  ])

  if (staff) {
    const shell = await getStaffShell()
    const viewAs = shell?.viewAs ?? null
    const firstProject = viewAs?.projects[0]
    return {
      kind: viewAs ? 'customer' : 'staff',
      staff: true,
      viewAs,
      companies: shell?.companies ?? [],
      showContentKalender,
      badge: viewAs?.kundennummer ?? null,
      projectId: firstProject?.id ?? null,
      companyId: viewAs?.companyId ?? null,
    }
  }

  const rows = await getUserProjectRoles()
  const projectRoles = rows.filter((row) => row.project_id)
  const isBuchhaltung = projectRoles.length === 0 && rows.some((row) => row.role === 'buchhaltung')

  if (isBuchhaltung) {
    return {
      kind: 'buchhaltung',
      staff: false,
      viewAs: null,
      companies: [],
      showContentKalender: false,
      badge: null,
      projectId: null,
      companyId: null,
    }
  }

  const first = projectRoles[0]
  const project = unwrapOne(first?.projects)
  const company = unwrapOne(project?.companies)

  return {
    kind: 'customer',
    staff: false,
    viewAs: null,
    companies: [],
    showContentKalender,
    badge: company?.kundennummer ?? null,
    projectId: first?.project_id ?? project?.id ?? null,
    companyId: company?.id ?? null,
  }
})
