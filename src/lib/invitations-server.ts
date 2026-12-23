import { createServiceClient } from '@/lib/supabase/service'
import { ROLE_LABELS, SERVICE_LABELS } from '@/lib/labels'
import {
  emailsMatch,
  invitationIsAccepted,
  invitationIsExpired,
  type InvitationRecord,
} from '@/lib/invitation-registration'
import { startOnboardingAfterInvite } from '@/lib/onboarding-server'

export type InvitationPreview = {
  email: string
  kind: 'customer' | 'team'
  companyName: string | null
  projectLabel: string | null
  roleLabel: string | null
  expired: boolean
  accepted: boolean
}

type InvitationRow = InvitationRecord & {
  projects:
    | { service_type: string; companies: { name: string } | { name: string }[] | null }
    | { service_type: string; companies: { name: string } | { name: string }[] | null }[]
    | null
}

function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

function serviceReady(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
}

export async function loadInvitationRecord(token: string): Promise<InvitationRecord | null> {
  if (!serviceReady()) return null

  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('invitations')
    .select('id, email, role, status, expires_at, company_id, project_id')
    .eq('token', token)
    .maybeSingle()

  if (error || !data) return null
  return data as InvitationRecord
}

export async function loadInvitationPreview(token: string): Promise<InvitationPreview | null> {
  if (!serviceReady()) return null

  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('invitations')
    .select('id, email, role, status, expires_at, company_id, project_id, projects(service_type, companies(name))')
    .eq('token', token)
    .maybeSingle()

  if (error || !data) return null

  const row = data as InvitationRow
  const project = unwrapOne(row.projects)
  const company = unwrapOne(project?.companies ?? null)
  const staffRole = row.role === 'awg_admin' || row.role === 'awg_team' || row.role === 'buchhaltung'

  return {
    email: row.email,
    kind: staffRole || !row.project_id ? 'team' : 'customer',
    companyName: company?.name ?? null,
    projectLabel: project ? (SERVICE_LABELS[project.service_type] ?? project.service_type) : null,
    roleLabel: ROLE_LABELS[row.role] ?? row.role,
    expired: invitationIsExpired(row),
    accepted: invitationIsAccepted(row),
  }
}

export async function findAuthUserIdByEmail(email: string): Promise<string | null> {
  if (!serviceReady()) return null
  const supabase = createServiceClient()
  const target = email.trim().toLowerCase()

  for (let page = 1; page <= 25; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 })
    if (error) {
      console.error('Auth-Nutzer konnten nicht gelesen werden', error.message)
      return null
    }
    const match = data.users.find((user) => (user.email ?? '').trim().toLowerCase() === target)
    if (match) return match.id
    if (data.users.length < 200) break
  }
  return null
}

export async function assignInvitationToUser(input: {
  token: string
  userId: string
  userEmail: string
}): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const invite = await loadInvitationRecord(input.token)
  if (!invite) return { ok: false, error: 'Diese Einladung ist ungültig oder nicht mehr verfügbar.', status: 404 }
  if (invitationIsAccepted(invite)) {
    return { ok: false, error: 'Diese Einladung wurde bereits angenommen.', status: 409 }
  }
  if (invitationIsExpired(invite) || invite.status !== 'offen') {
    return { ok: false, error: 'Diese Einladung ist abgelaufen.', status: 410 }
  }
  if (!emailsMatch(invite.email, input.userEmail)) {
    return { ok: false, error: 'Diese Einladung gehört zu einer anderen E-Mail-Adresse.', status: 403 }
  }

  const supabase = createServiceClient()
  let existingQuery = supabase.from('user_project_roles').select('id').eq('user_id', input.userId).eq('role', invite.role)
  existingQuery = invite.project_id
    ? existingQuery.eq('project_id', invite.project_id)
    : existingQuery.is('project_id', null)
  const existing = await existingQuery.maybeSingle()
  if (existing.error) {
    console.error('Bestehende Rolle konnte nicht geprüft werden', existing.error.message)
    return { ok: false, error: 'Die Einladung konnte nicht zugeordnet werden.', status: 500 }
  }

  if (!existing.data) {
    const inserted = await supabase.from('user_project_roles').insert({
      user_id: input.userId,
      project_id: invite.project_id,
      role: invite.role,
    })
    if (inserted.error) {
      console.error('Rolle konnte nicht zugewiesen werden', inserted.error.message)
      return { ok: false, error: 'Die Einladung konnte nicht zugeordnet werden.', status: 500 }
    }
  }

  const claimed = await supabase
    .from('invitations')
    .update({ status: 'angenommen' })
    .eq('id', invite.id)
    .eq('status', 'offen')
    .select('id')
    .maybeSingle()

  if (claimed.error || !claimed.data) {
    return { ok: false, error: 'Diese Einladung wurde bereits angenommen.', status: 409 }
  }

  await startOnboardingAfterInvite({
    userId: input.userId,
    role: invite.role,
    companyId: invite.company_id,
    projectId: invite.project_id,
  })

  return { ok: true }
}
