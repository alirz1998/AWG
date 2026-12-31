import {
  getBuchhaltungTabs,
  getCustomerTabs,
  getStaffTabs,
  STAFF_DESKTOP_LINKS,
  STAFF_MORE_LINKS,
  CUSTOMER_MORE_LINKS,
  type AppTab,
  type MoreLink,
} from '@/lib/navigation'

export const STAFF_ROLES = new Set(['awg_admin', 'awg_team'])

export type PortalKind = 'staff' | 'customer' | 'buchhaltung' | 'guest'

export type PortalRoleRow = {
  role: string
  project_id: string | null
}

export function rolesIndicateStaff(roles: PortalRoleRow[] | null | undefined): boolean {
  return (roles ?? []).some((row) => STAFF_ROLES.has(row.role))
}

export function rolesIndicateBuchhaltung(roles: PortalRoleRow[] | null | undefined): boolean {
  const rows = roles ?? []
  const hasProject = rows.some((row) => Boolean(row.project_id))
  return !hasProject && rows.some((row) => row.role === 'buchhaltung')
}

export function resolvePortalKind(input: {
  authenticated: boolean
  staff: boolean
  viewAsActive: boolean
  buchhaltung: boolean
}): PortalKind {
  if (!input.authenticated) return 'guest'
  if (input.staff) return input.viewAsActive ? 'customer' : 'staff'
  if (input.buchhaltung) return 'buchhaltung'
  return 'customer'
}

export function shellShowsAdminSwitcher(input: { staff: boolean; kind: PortalKind }): boolean {
  return input.staff && input.kind !== 'guest'
}

export function tabsForPortal(input: {
  kind: PortalKind
  showContentKalender: boolean
  projectId?: string | null
  companyId?: string | null
  customerRole?: string | null
  questionnaireSubmitted?: boolean
}): AppTab[] {
  if (input.kind === 'buchhaltung') return getBuchhaltungTabs()
  if (input.kind === 'staff') return getStaffTabs(true)
  if (input.kind === 'guest') return []
  const accountingCustomer = input.customerRole === 'buchhaltung_kunde'
  return getCustomerTabs({
    showContentKalender: accountingCustomer ? false : input.showContentKalender,
    projectId: input.projectId ?? undefined,
    companyId: input.companyId ?? undefined,
    questionnaireSubmitted: Boolean(input.questionnaireSubmitted),
  }).filter((tab) => !(accountingCustomer && tab.id === 'fragebogen'))
}

export function desktopLinksForPortal(input: {
  kind: PortalKind
  showContentKalender: boolean
  projectId?: string | null
  companyId?: string | null
  staffRole?: string | null
  customerRole?: string | null
  questionnaireSubmitted?: boolean
}): MoreLink[] {
  if (input.kind === 'buchhaltung') return [{ label: 'Buchhaltung', href: '/admin/buchhaltung' }]
  if (input.kind === 'staff') {
    return STAFF_DESKTOP_LINKS.filter((link) => {
      if (link.href === '/content-kalender' && !input.showContentKalender) return false
      if (link.href === '/admin/team' && input.staffRole && input.staffRole !== 'awg_admin') return false
      if (link.href === '/admin/buchhaltung' && input.staffRole && input.staffRole !== 'awg_admin') return false
      return true
    })
  }
  if (input.kind === 'guest') return []
  const links = [
    ...tabsForPortal(input)
      .filter((tab) => tab.id !== 'mehr')
      .map((tab) => ({ label: tab.label === 'Content' ? 'Content-Kalender' : tab.label, href: tab.href })),
  ]
  if (input.customerRole !== 'buchhaltung_kunde') {
    links.push({ label: 'Chat', href: '/chat' })
    if (input.questionnaireSubmitted) {
      links.push({
        label: 'Fragebogen (ausgefüllt)',
        href: input.projectId ? `/fragebogen?project=${input.projectId}` : '/fragebogen',
      })
    }
    links.push({ label: 'Kalender abonnieren', href: '/kalender-abo' })
  }
  return links
}

export function moreLinksForPortal(
  kind: PortalKind,
  staffRole?: string | null,
  extras?: { questionnaireSubmitted?: boolean; projectId?: string | null; customerRole?: string | null },
): MoreLink[] {
  if (kind === 'buchhaltung' || kind === 'guest') return []
  if (kind === 'staff') {
    return STAFF_MORE_LINKS.filter((link) => {
      if (link.href === '/admin/team' && staffRole && staffRole !== 'awg_admin') return false
      if (link.href === '/admin/buchhaltung' && staffRole && staffRole !== 'awg_admin') return false
      if (link.href.startsWith('/onboarding') && staffRole === 'buchhaltung') return false
      return true
    })
  }
  if (extras?.questionnaireSubmitted && extras.customerRole !== 'buchhaltung_kunde') {
    const projectQuery = extras.projectId ? `?project=${extras.projectId}` : ''
    const [chatLink, ...rest] = CUSTOMER_MORE_LINKS
    return [
      ...(chatLink ? [chatLink] : []),
      { label: 'Fragebogen (ausgefüllt)', href: `/fragebogen${projectQuery}` },
      ...rest,
    ]
  }
  return CUSTOMER_MORE_LINKS
}
