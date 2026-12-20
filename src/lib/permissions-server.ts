import { cache } from 'react'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getAuthUser, getUserProjectRoles, type AuthRoleRow } from '@/lib/auth-session'
import {
  adminPathCapability,
  fallbackPathForRoles,
  primaryCustomerRole,
  primaryStaffRole,
  rolesHaveCapability,
  type Capability,
} from '@/lib/permissions'
import { getActiveViewAs } from '@/lib/view-as-server'

export type CallerAccess = {
  userId: string
  roles: AuthRoleRow[]
  staffRole: ReturnType<typeof primaryStaffRole>
  customerRole: ReturnType<typeof primaryCustomerRole>
  viewAsActive: boolean
}

export const getCallerAccess = cache(async (): Promise<CallerAccess | null> => {
  const user = await getAuthUser()
  if (!user) return null
  const [roles, viewAs] = await Promise.all([getUserProjectRoles(), getActiveViewAs()])
  return {
    userId: user.id,
    roles,
    staffRole: primaryStaffRole(roles),
    customerRole: primaryCustomerRole(roles),
    viewAsActive: Boolean(viewAs),
  }
})

export async function requireSignedIn(): Promise<CallerAccess> {
  const access = await getCallerAccess()
  if (!access) redirect('/login')
  return access
}

export async function requireCapability(capability: Capability): Promise<CallerAccess> {
  const access = await requireSignedIn()
  if (access.viewAsActive && capability !== 'accounting' && capability !== 'team.manage') {
    return access
  }
  if (!rolesHaveCapability(access.roles, capability)) {
    redirect(fallbackPathForRoles(access.roles))
  }
  return access
}

export async function requireAdminPathAccess(): Promise<CallerAccess> {
  const access = await requireSignedIn()
  const headerStore = await headers()
  const pathname = headerStore.get('x-pathname') ?? ''
  const needed = adminPathCapability(pathname)

  if (needed === 'admin-home') {
    redirect(fallbackPathForRoles(access.roles) === '/admin/buchhaltung' ? '/admin/buchhaltung' : '/dashboard')
  }

  if (access.staffRole === 'buchhaltung') {
    if (needed !== 'accounting') redirect('/admin/buchhaltung')
    return access
  }

  if (!access.staffRole) {
    redirect('/dashboard')
  }

  if (needed === 'staff' || needed === null) {
    return access
  }

  if (!rolesHaveCapability(access.roles, needed)) {
    redirect(fallbackPathForRoles(access.roles))
  }

  return access
}

export function callerCan(access: CallerAccess | null, capability: Capability): boolean {
  if (!access) return false
  if (access.viewAsActive) {
    return capability !== 'accounting' && capability !== 'team.manage' && capability !== 'customers.delete'
  }
  return rolesHaveCapability(access.roles, capability)
}
