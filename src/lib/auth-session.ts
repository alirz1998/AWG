import { cache } from 'react'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export type AuthCompany = {
  id: string
  name: string
  kundennummer: string | null
  metricool_blog_id?: string | null
}

export type AuthProject = {
  id: string
  service_type: string
  status: string
  companies: AuthCompany | AuthCompany[] | null
}

export type AuthRoleRow = {
  role: string
  project_id: string | null
  projects: AuthProject | AuthProject[] | null
}

const ROLE_SELECT =
  'role, project_id, projects(id, service_type, status, companies(id, name, kundennummer, metricool_blog_id))'
const ROLE_SELECT_FALLBACK =
  'role, project_id, projects(id, service_type, status, companies(id, name, kundennummer))'

export const getAuthUser = cache(async (): Promise<User | null> => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return null
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    return user
  } catch {
    return null
  }
})

export const getUserProjectRoles = cache(async (): Promise<AuthRoleRow[]> => {
  const user = await getAuthUser()
  if (!user) return []

  const supabase = await createClient()
  const withBlog = await supabase.from('user_project_roles').select(ROLE_SELECT)
  const missingColumn = (withBlog.error?.message ?? '').toLowerCase().includes('metricool_blog_id')
  if (!missingColumn) {
    return (withBlog.data ?? []) as AuthRoleRow[]
  }

  const fallback = await supabase.from('user_project_roles').select(ROLE_SELECT_FALLBACK)
  return (fallback.data ?? []) as AuthRoleRow[]
})

export function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}
