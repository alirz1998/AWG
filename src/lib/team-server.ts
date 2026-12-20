import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { isStaffRole, type StaffRole } from '@/lib/permissions'

export type TeamMember = {
  userId: string
  role: StaffRole
  email: string | null
  name: string | null
}

export type TeamInvite = {
  id: string
  email: string
  role: string
  status: string
  token: string
  expires_at: string
}

function serviceReady(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
}

async function emailsByUserId(userIds: string[]): Promise<Map<string, { email: string | null; name: string | null }>> {
  const map = new Map<string, { email: string | null; name: string | null }>()
  if (!serviceReady() || userIds.length === 0) return map

  const supabase = createServiceClient()
  for (const userId of userIds) {
    const { data, error } = await supabase.auth.admin.getUserById(userId)
    if (error || !data.user) continue
    const meta = data.user.user_metadata ?? {}
    const vorname = typeof meta.vorname === 'string' ? meta.vorname.trim() : ''
    const nachname = typeof meta.nachname === 'string' ? meta.nachname.trim() : ''
    const name = [vorname, nachname].filter(Boolean).join(' ') || null
    map.set(userId, { email: data.user.email ?? null, name })
  }
  return map
}

export async function loadTeamDirectory(): Promise<{ members: TeamMember[]; invites: TeamInvite[] }> {
  const supabase = await createClient()
  const [{ data: roleRows }, { data: inviteRows }] = await Promise.all([
    supabase
      .from('user_project_roles')
      .select('user_id, role, project_id')
      .in('role', ['awg_admin', 'awg_team', 'buchhaltung'])
      .is('project_id', null),
    supabase
      .from('invitations')
      .select('id, email, role, status, token, expires_at, project_id')
      .is('project_id', null)
      .in('role', ['awg_admin', 'awg_team', 'buchhaltung'])
      .order('created_at', { ascending: false }),
  ])

  const membersRaw = (roleRows ?? []).filter((row) => isStaffRole(row.role))
  const identities = await emailsByUserId([...new Set(membersRaw.map((row) => row.user_id))])

  const members: TeamMember[] = membersRaw.map((row) => {
    const identity = identities.get(row.user_id)
    return {
      userId: row.user_id,
      role: row.role as StaffRole,
      email: identity?.email ?? null,
      name: identity?.name ?? null,
    }
  })

  members.sort((a, b) => (a.email ?? a.userId).localeCompare(b.email ?? b.userId, 'de'))

  const invites: TeamInvite[] = (inviteRows ?? [])
    .filter((row) => row.status === 'offen')
    .map((row) => ({
      id: row.id,
      email: row.email,
      role: row.role,
      status: row.status,
      token: row.token,
      expires_at: row.expires_at,
    }))

  return { members, invites }
}
