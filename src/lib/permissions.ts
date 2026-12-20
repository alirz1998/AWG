export const AWG_ADMIN_ROLE = 'awg_admin'
export const AWG_TEAM_ROLE = 'awg_team'
export const AWG_ACCOUNTING_ROLE = 'buchhaltung'

export const STAFF_ROLES = [AWG_ADMIN_ROLE, AWG_TEAM_ROLE, AWG_ACCOUNTING_ROLE] as const
export const AWG_INTERNAL_STAFF_ROLES = [AWG_ADMIN_ROLE, AWG_TEAM_ROLE] as const

export const CUSTOMER_ROLES = [
  'geschaeftsfuehrer',
  'inhaber',
  'marketingabteilung',
  'buchhaltung_kunde',
  'ansprechperson',
] as const

export type StaffRole = (typeof STAFF_ROLES)[number]
export type CustomerRole = (typeof CUSTOMER_ROLES)[number]
export type AppRole = StaffRole | CustomerRole

export type Capability =
  | 'customers.read'
  | 'customers.write'
  | 'customers.delete'
  | 'team.manage'
  | 'invites.customer'
  | 'accounting'
  | 'leads'
  | 'projects'
  | 'documents'
  | 'documents.commercial'
  | 'credentials'
  | 'brandKit.read'
  | 'brandKit.write'
  | 'contentCalendar'
  | 'approvals'
  | 'meetings'
  | 'deadlines'
  | 'calendar'
  | 'links'
  | 'questionnaire'

export type RoleRow = {
  role: string
  project_id: string | null
}

const ALL_CAPABILITIES: Capability[] = [
  'customers.read',
  'customers.write',
  'customers.delete',
  'team.manage',
  'invites.customer',
  'accounting',
  'leads',
  'projects',
  'documents',
  'documents.commercial',
  'credentials',
  'brandKit.read',
  'brandKit.write',
  'contentCalendar',
  'approvals',
  'meetings',
  'deadlines',
  'calendar',
  'links',
  'questionnaire',
]

const ROLE_CAPABILITIES: Record<AppRole, readonly Capability[]> = {
  awg_admin: ALL_CAPABILITIES,
  awg_team: [
    'customers.read',
    'customers.write',
    'invites.customer',
    'leads',
    'projects',
    'documents',
    'documents.commercial',
    'credentials',
    'brandKit.read',
    'brandKit.write',
    'contentCalendar',
    'approvals',
    'meetings',
    'deadlines',
    'calendar',
    'links',
    'questionnaire',
  ],
  buchhaltung: ['accounting'],
  geschaeftsfuehrer: [
    'projects',
    'documents',
    'documents.commercial',
    'credentials',
    'brandKit.read',
    'contentCalendar',
    'approvals',
    'meetings',
    'deadlines',
    'calendar',
    'links',
    'questionnaire',
  ],
  inhaber: [
    'projects',
    'documents',
    'documents.commercial',
    'credentials',
    'brandKit.read',
    'contentCalendar',
    'approvals',
    'meetings',
    'deadlines',
    'calendar',
    'links',
    'questionnaire',
  ],
  marketingabteilung: [
    'projects',
    'documents',
    'brandKit.read',
    'contentCalendar',
    'approvals',
    'meetings',
    'links',
    'questionnaire',
  ],
  buchhaltung_kunde: ['documents', 'documents.commercial'],
  ansprechperson: [
    'projects',
    'documents',
    'brandKit.read',
    'approvals',
    'meetings',
    'deadlines',
    'calendar',
    'links',
    'questionnaire',
  ],
}

const DOCUMENT_TYPES_BY_ROLE: Record<AppRole, readonly string[] | 'all'> = {
  awg_admin: 'all',
  awg_team: 'all',
  buchhaltung: [],
  geschaeftsfuehrer: 'all',
  inhaber: 'all',
  marketingabteilung: ['angebot', 'dokument'],
  buchhaltung_kunde: ['rechnung', 'angebot'],
  ansprechperson: ['dokument'],
}

export const CUSTOMER_INVITE_ROLES: { value: CustomerRole; label: string }[] = [
  { value: 'geschaeftsfuehrer', label: 'Geschäftsführer' },
  { value: 'inhaber', label: 'Inhaber' },
  { value: 'marketingabteilung', label: 'Marketingabteilung' },
  { value: 'buchhaltung_kunde', label: 'Buchhaltung (Kunde)' },
  { value: 'ansprechperson', label: 'Ansprechperson' },
]

export const STAFF_INVITE_ROLES: { value: StaffRole; label: string }[] = [
  { value: 'awg_team', label: 'AWG Team' },
  { value: 'awg_admin', label: 'AWG Admin' },
  { value: 'buchhaltung', label: 'AWG Buchhaltung' },
]

export function isAppRole(value: string): value is AppRole {
  return value in ROLE_CAPABILITIES
}

export function isStaffRole(value: string): value is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(value)
}

export function isInternalStaffRole(value: string): boolean {
  return (AWG_INTERNAL_STAFF_ROLES as readonly string[]).includes(value)
}

export function isCustomerRole(value: string): value is CustomerRole {
  return (CUSTOMER_ROLES as readonly string[]).includes(value)
}

export function capabilitiesForRole(role: string): readonly Capability[] {
  if (!isAppRole(role)) return []
  return ROLE_CAPABILITIES[role]
}

export function roleHasCapability(role: string, capability: Capability): boolean {
  return capabilitiesForRole(role).includes(capability)
}

export function rolesHaveCapability(roles: readonly RoleRow[] | null | undefined, capability: Capability): boolean {
  return (roles ?? []).some((row) => roleHasCapability(row.role, capability))
}

export function primaryStaffRole(roles: readonly RoleRow[] | null | undefined): StaffRole | null {
  const rows = roles ?? []
  if (rows.some((row) => row.role === AWG_ADMIN_ROLE)) return AWG_ADMIN_ROLE
  if (rows.some((row) => row.role === AWG_TEAM_ROLE)) return AWG_TEAM_ROLE
  if (rows.some((row) => row.role === AWG_ACCOUNTING_ROLE && !row.project_id)) return AWG_ACCOUNTING_ROLE
  return null
}

export function primaryCustomerRole(roles: readonly RoleRow[] | null | undefined): CustomerRole | null {
  const rows = (roles ?? []).filter((row) => isCustomerRole(row.role))
  const ranked: CustomerRole[] = [
    'geschaeftsfuehrer',
    'inhaber',
    'marketingabteilung',
    'ansprechperson',
    'buchhaltung_kunde',
  ]
  for (const role of ranked) {
    if (rows.some((row) => row.role === role)) return role
  }
  return null
}

export function customerRoleForProject(
  roles: readonly RoleRow[] | null | undefined,
  projectId: string,
): CustomerRole | null {
  const match = (roles ?? []).find((row) => row.project_id === projectId && isCustomerRole(row.role))
  return match && isCustomerRole(match.role) ? match.role : null
}

export function allowedDocumentTypes(role: string | null | undefined): readonly string[] | 'all' {
  if (!role || !isAppRole(role)) return []
  return DOCUMENT_TYPES_BY_ROLE[role]
}

export function canViewDocumentType(role: string | null | undefined, docType: string): boolean {
  const allowed = allowedDocumentTypes(role)
  if (allowed === 'all') return true
  return allowed.includes(docType)
}

export function filterDocumentsByRole<T extends { doc_type: string }>(
  documents: T[],
  role: string | null | undefined,
): T[] {
  return documents.filter((doc) => canViewDocumentType(role, doc.doc_type))
}

export type StaffRoleChangeInput = {
  actorUserId: string
  actorRole: string | null
  targetUserId: string
  currentRole: string
  nextRole: string
  adminCount: number
}

export type StaffRoleChangeResult = { ok: true } | { ok: false; error: string }

export function validateStaffRoleChange(input: StaffRoleChangeInput): StaffRoleChangeResult {
  if (input.actorRole !== AWG_ADMIN_ROLE) {
    return { ok: false, error: 'Nur AWG Admin darf Team-Rollen ändern.' }
  }
  if (!isStaffRole(input.currentRole) || !isStaffRole(input.nextRole)) {
    return { ok: false, error: 'Diese Rolle ist für das AWG-Team nicht gültig.' }
  }
  if (input.currentRole === input.nextRole) {
    return { ok: true }
  }
  if (input.actorUserId === input.targetUserId && input.nextRole !== AWG_ADMIN_ROLE) {
    return { ok: false, error: 'Du kannst dich nicht selbst aus der Admin-Rolle nehmen.' }
  }
  if (input.currentRole === AWG_ADMIN_ROLE && input.nextRole !== AWG_ADMIN_ROLE && input.adminCount <= 1) {
    return { ok: false, error: 'Der letzte AWG Admin kann nicht herabgestuft werden.' }
  }
  return { ok: true }
}

export function adminPathCapability(pathname: string): Capability | 'staff' | 'admin-home' | null {
  if (pathname === '/admin' || pathname === '/admin/') return 'admin-home'
  if (pathname.startsWith('/admin/buchhaltung')) return 'accounting'
  if (pathname.startsWith('/admin/team')) return 'team.manage'
  if (pathname.startsWith('/admin/leads')) return 'leads'
  if (pathname.startsWith('/admin/einladungen')) return 'invites.customer'
  if (pathname.startsWith('/admin/kunden')) return 'customers.read'
  if (pathname.startsWith('/admin/zugangsdaten')) return 'credentials'
  if (pathname.startsWith('/admin/dokumente')) return 'documents'
  if (pathname.startsWith('/admin/meetings')) return 'meetings'
  if (pathname.startsWith('/admin/deadlines')) return 'deadlines'
  if (pathname.startsWith('/admin/kalender') || pathname.startsWith('/admin/termine')) return 'calendar'
  if (pathname.startsWith('/admin/links')) return 'links'
  if (pathname.startsWith('/admin/projekte')) return 'projects'
  if (pathname.startsWith('/admin/als-kunde')) return 'staff'
  if (pathname.startsWith('/admin')) return 'staff'
  return null
}

export function fallbackPathForRoles(roles: readonly RoleRow[] | null | undefined): string {
  const staff = primaryStaffRole(roles)
  if (staff === AWG_ACCOUNTING_ROLE) return '/admin/buchhaltung'
  if (staff) return '/dashboard'
  if (primaryCustomerRole(roles) === 'buchhaltung_kunde') return '/dashboard'
  return '/dashboard'
}
