// Wer `/fragebogen` sieht. Entspricht is_awg_staff(): awg_admin und awg_team.
const STAFF_ROLES = new Set(['awg_admin', 'awg_team'])

export type FragebogenAccess =
  | { mode: 'edit'; projectId: string }
  | { mode: 'preview' }
  | { mode: 'unassigned' }

export function resolveFragebogenAccess(
  roles: { role?: unknown; project_id?: unknown }[] | null | undefined,
  projectParam: string | null
): FragebogenAccess {
  // Explizites Projekt (z. B. aus der Admin-Projektansicht) bleibt der echte Speicher-Flow.
  if (projectParam) return { mode: 'edit', projectId: projectParam }

  const ownProjectId = (roles ?? []).find(
    (role) => typeof role.project_id === 'string' && role.project_id.length > 0
  )?.project_id

  if (typeof ownProjectId === 'string') return { mode: 'edit', projectId: ownProjectId }

  const isStaff = (roles ?? []).some((role) => typeof role.role === 'string' && STAFF_ROLES.has(role.role))
  if (isStaff) return { mode: 'preview' }

  return { mode: 'unassigned' }
}
