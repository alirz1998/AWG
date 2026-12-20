import { NextResponse } from 'next/server'
import { getAuthUser, getUserProjectRoles } from '@/lib/auth-session'
import { isStaffRole, primaryStaffRole, validateStaffRoleChange } from '@/lib/permissions'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }

  const roles = await getUserProjectRoles()
  const actorRole = primaryStaffRole(roles)
  if (actorRole !== 'awg_admin') {
    return NextResponse.json({ error: 'Nur AWG Admin darf Team-Rollen ändern.' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400 })
  }

  const userId = body && typeof body === 'object' && 'userId' in body ? (body as { userId?: unknown }).userId : null
  const role = body && typeof body === 'object' && 'role' in body ? (body as { role?: unknown }).role : null
  if (typeof userId !== 'string' || typeof role !== 'string' || !isStaffRole(role)) {
    return NextResponse.json({ error: 'Ungültige Angaben.' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: targetRows, error: targetError } = await supabase
    .from('user_project_roles')
    .select('id, role, project_id')
    .eq('user_id', userId)
    .is('project_id', null)
    .in('role', ['awg_admin', 'awg_team', 'buchhaltung'])

  if (targetError || !targetRows || targetRows.length === 0) {
    return NextResponse.json({ error: 'Team-Mitglied nicht gefunden.' }, { status: 404 })
  }

  const currentRole = primaryStaffRole(targetRows.map((row) => ({ role: row.role, project_id: row.project_id })))
  if (!currentRole) {
    return NextResponse.json({ error: 'Team-Mitglied nicht gefunden.' }, { status: 404 })
  }

  const { data: adminRows } = await supabase
    .from('user_project_roles')
    .select('user_id')
    .eq('role', 'awg_admin')
    .is('project_id', null)

  const adminCount = new Set((adminRows ?? []).map((row) => row.user_id)).size
  const check = validateStaffRoleChange({
    actorUserId: user.id,
    actorRole,
    targetUserId: userId,
    currentRole,
    nextRole: role,
    adminCount,
  })
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 409 })
  }

  const writer = process.env.SUPABASE_SERVICE_ROLE_KEY ? createServiceClient() : supabase
  const { error: updateError } = await writer
    .from('user_project_roles')
    .update({ role })
    .eq('user_id', userId)
    .is('project_id', null)
    .in('role', ['awg_admin', 'awg_team', 'buchhaltung'])

  if (updateError) {
    return NextResponse.json({ error: 'Rolle konnte nicht gespeichert werden.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
