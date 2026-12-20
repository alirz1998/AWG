import { createClient } from '@/lib/supabase/server'
import { getAuthUser, getUserProjectRoles } from '@/lib/auth-session'
import { getDemoOverview, type Milestone, type ProjectContent } from '@/lib/demo-customer'
import { getProjectOverview, type Deadline } from '@/lib/project-overview'
import type { PortalProject, ViewAsState } from '@/lib/view-as'
import { getActiveViewAs } from '@/lib/view-as-server'
import {
  customerRoleForProject,
  filterDocumentsByRole,
  roleHasCapability,
  type CustomerRole,
} from '@/lib/permissions'

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>

type RoleRow = {
  project_id: string | null
  projects:
    | {
        id: string
        service_type: string
        status: string
        companies: { name: string; kundennummer: string | null } | { name: string; kundennummer: string | null }[] | null
      }
    | {
        id: string
        service_type: string
        status: string
        companies: { name: string; kundennummer: string | null } | { name: string; kundennummer: string | null }[] | null
      }[]
    | null
}

export type LoadedPortal = {
  supabase: SupabaseServerClient
  project: PortalProject
  projects: PortalProject[]
  preview: ViewAsState | null
  role: CustomerRole | 'awg_staff'
}

export function deadlinesToMilestones(deadlines: Deadline[]): Milestone[] {
  return deadlines.map((deadline) => ({
    id: deadline.id,
    title: deadline.title,
    due_date: deadline.due_date,
    state: 'offen' as const,
  }))
}

function selectProject(projects: PortalProject[], projectParam: string | undefined, strict: boolean): PortalProject | null {
  if (projectParam) {
    const match = projects.find((project) => project.id === projectParam)
    if (match) return match
    if (strict) return null
  } else if (strict) {
    return null
  }
  return projects[0] ?? null
}

function projectFromRole(row: RoleRow): PortalProject | null {
  if (!row.project_id || !row.projects) return null
  const project = Array.isArray(row.projects) ? row.projects[0] : row.projects
  if (!project?.id) return null
  const company = Array.isArray(project.companies) ? project.companies[0] : project.companies
  return {
    id: project.id,
    service_type: project.service_type,
    status: project.status,
    companyName: company?.name ?? '',
    kundennummer: company?.kundennummer ?? null,
  }
}

export async function loadPortalProject(
  projectParam?: string,
  options?: { strict?: boolean }
): Promise<{ ok: true; portal: LoadedPortal } | { ok: false; redirectTo: string } | { ok: false; notFound: true }> {
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) return { ok: false, redirectTo: '/login' }

  const [preview, roles] = await Promise.all([getActiveViewAs(supabase), getUserProjectRoles()])
  const strict = options?.strict ?? false

  if (preview) {
    const project = selectProject(preview.projects, projectParam, strict)
    if (!project) {
      if (preview.projects.length === 0) return { ok: false, redirectTo: '/dashboard' }
      return { ok: false, notFound: true }
    }
    return {
      ok: true,
      portal: { supabase, project, projects: preview.projects, preview, role: 'awg_staff' },
    }
  }

  const projects = (roles as RoleRow[]).map(projectFromRole).filter((project): project is PortalProject => !!project)
  const project = selectProject(projects, projectParam, strict)
  if (!project) {
    if (strict) return { ok: false, notFound: true }
    return { ok: false, redirectTo: '/dashboard' }
  }

  const role = customerRoleForProject(roles, project.id) ?? 'ansprechperson'
  return { ok: true, portal: { supabase, project, projects, preview: null, role } }
}

export async function loadProjectContent(portal: LoadedPortal): Promise<ProjectContent> {
  if (portal.preview?.mode === 'demo') {
    const demo = getDemoOverview(portal.project.id)
    return {
      ...demo,
      documents: filterDocumentsByRole(demo.documents, portal.role === 'awg_staff' ? 'awg_admin' : portal.role),
      credentials: roleHasCapability(portal.role === 'awg_staff' ? 'awg_admin' : portal.role, 'credentials')
        ? demo.credentials
        : [],
    }
  }
  const overview = await getProjectOverview(portal.supabase, portal.project.id)
  const role = portal.role === 'awg_staff' ? 'awg_admin' : portal.role
  return {
    ...overview,
    documents: filterDocumentsByRole(overview.documents, role),
    credentials: roleHasCapability(role, 'credentials') ? overview.credentials : [],
    links: roleHasCapability(role, 'links') ? overview.links : [],
    deadlines: roleHasCapability(role, 'deadlines') ? overview.deadlines : [],
    calendarEntries: roleHasCapability(role, 'calendar') ? overview.calendarEntries : [],
    meetings: roleHasCapability(role, 'meetings') ? overview.meetings : [],
    questionnaireAnswers: roleHasCapability(role, 'questionnaire') ? overview.questionnaireAnswers : {},
    milestones: deadlinesToMilestones(roleHasCapability(role, 'deadlines') ? overview.deadlines : []),
  }
}

export function portalCan(portal: LoadedPortal, capability: Parameters<typeof roleHasCapability>[1]): boolean {
  const role = portal.role === 'awg_staff' ? 'awg_admin' : portal.role
  return roleHasCapability(role, capability)
}
