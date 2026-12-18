import { createClient } from '@/lib/supabase/server'
import { getDemoOverview, type Milestone, type ProjectContent } from '@/lib/demo-customer'
import { getProjectOverview, type Deadline } from '@/lib/project-overview'
import type { PortalProject, ViewAsState } from '@/lib/view-as'
import { getActiveViewAs } from '@/lib/view-as-server'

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
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, redirectTo: '/login' }

  const preview = await getActiveViewAs(supabase)
  const strict = options?.strict ?? false

  if (preview) {
    const project = selectProject(preview.projects, projectParam, strict)
    if (!project) {
      if (preview.projects.length === 0) return { ok: false, redirectTo: '/dashboard' }
      return { ok: false, notFound: true }
    }
    return { ok: true, portal: { supabase, project, projects: preview.projects, preview } }
  }

  const { data: roles } = await supabase
    .from('user_project_roles')
    .select('project_id, projects(id, service_type, status, companies(name, kundennummer))')

  const projects = ((roles ?? []) as RoleRow[]).map(projectFromRole).filter((project): project is PortalProject => !!project)
  const project = selectProject(projects, projectParam, strict)
  if (!project) {
    if (strict) return { ok: false, notFound: true }
    return { ok: false, redirectTo: '/dashboard' }
  }

  return { ok: true, portal: { supabase, project, projects, preview: null } }
}

export async function loadProjectContent(portal: LoadedPortal): Promise<ProjectContent> {
  if (portal.preview?.mode === 'demo') return getDemoOverview(portal.project.id)
  const overview = await getProjectOverview(portal.supabase, portal.project.id)
  return { ...overview, milestones: deadlinesToMilestones(overview.deadlines) }
}
