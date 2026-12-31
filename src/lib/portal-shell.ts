import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getAuthUser, getUserProjectRoles, unwrapOne } from '@/lib/auth-session'
import { userCanAccessContentKalender } from '@/lib/content-kalender-access-server'
import {
  resolvePortalKind,
  rolesIndicateBuchhaltung,
  rolesIndicateStaff,
  type PortalKind,
} from '@/lib/portal-shell-resolve'
import { primaryCustomerRole, primaryStaffRole, type CustomerRole, type StaffRole } from '@/lib/permissions'
import { getStaffShell, userIsAwgStaff, type StaffCompanyOption } from '@/lib/view-as-server'
import type { ViewAsState } from '@/lib/view-as'
import { loadQuestionnaireSubmitted } from '@/lib/questionnaire-status-server'

export type { PortalKind }

export type PortalShell = {
  kind: PortalKind
  staff: boolean
  viewAs: ViewAsState | null
  companies: StaffCompanyOption[]
  showContentKalender: boolean
  badge: string | null
  projectId: string | null
  companyId: string | null
  staffRole: StaffRole | null
  customerRole: CustomerRole | null
  questionnaireSubmitted: boolean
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
  staffRole: null,
  customerRole: null,
  questionnaireSubmitted: false,
}

export const getPortalShell = cache(async (): Promise<PortalShell> => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return EMPTY_SHELL
  }

  const user = await getAuthUser()
  if (!user) return EMPTY_SHELL

  const supabase = await createClient()
  const [roles, staffFlag, showContentKalender] = await Promise.all([
    getUserProjectRoles(),
    userIsAwgStaff(supabase, user.id),
    userCanAccessContentKalender(supabase),
  ])

  const staff = staffFlag || rolesIndicateStaff(roles)

  if (staff) {
    const shell = await getStaffShell()
    const viewAs = shell?.viewAs ?? null
    const firstProject = viewAs?.projects[0]
    const questionnaireSubmitted =
      viewAs && viewAs.mode !== 'demo' && firstProject?.id
        ? await loadQuestionnaireSubmitted(supabase, firstProject.id)
        : false
    return {
      kind: resolvePortalKind({
        authenticated: true,
        staff: true,
        viewAsActive: Boolean(viewAs),
        buchhaltung: false,
      }),
      staff: true,
      viewAs,
      companies: shell?.companies ?? [],
      showContentKalender,
      badge: viewAs?.kundennummer ?? null,
      projectId: firstProject?.id ?? null,
      companyId: viewAs?.companyId ?? null,
      staffRole: primaryStaffRole(roles) ?? 'awg_team',
      customerRole: viewAs ? 'geschaeftsfuehrer' : null,
      questionnaireSubmitted,
    }
  }

  const projectRoles = roles.filter((row) => row.project_id)
  const isBuchhaltung = rolesIndicateBuchhaltung(roles)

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
      staffRole: 'buchhaltung',
      customerRole: null,
      questionnaireSubmitted: false,
    }
  }

  const first = projectRoles[0]
  const project = unwrapOne(first?.projects)
  const company = unwrapOne(project?.companies)
  const projectId = first?.project_id ?? project?.id ?? null
  const questionnaireSubmitted = await loadQuestionnaireSubmitted(supabase, projectId)

  return {
    kind: resolvePortalKind({
      authenticated: true,
      staff: false,
      viewAsActive: false,
      buchhaltung: false,
    }),
    staff: false,
    viewAs: null,
    companies: [],
    showContentKalender,
    badge: company?.kundennummer ?? null,
    projectId,
    companyId: company?.id ?? null,
    staffRole: null,
    customerRole: primaryCustomerRole(roles),
    questionnaireSubmitted,
  }
})
