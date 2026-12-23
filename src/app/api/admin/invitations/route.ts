import { NextResponse } from 'next/server'
import { getAuthUser, getUserProjectRoles } from '@/lib/auth-session'
import { validateCustomerInviteContracts, isMissingInviteContractsColumn } from '@/lib/invite-contracts'
import { rolesHaveCapability } from '@/lib/permissions'
import { rolesIndicateStaff } from '@/lib/portal-shell-resolve'
import { createClient } from '@/lib/supabase/server'
import { userIsAwgStaff } from '@/lib/view-as-server'

export const dynamic = 'force-dynamic'

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const user = await getAuthUser()
  if (!user) return json({ error: 'Nicht angemeldet.' }, 401)

  const supabase = await createClient()
  const roles = await getUserProjectRoles()
  const staff = (await userIsAwgStaff(supabase, user.id)) || rolesIndicateStaff(roles)
  if (!staff || !rolesHaveCapability(roles, 'invites.customer')) {
    return json({ error: 'Nur AWG-Team darf Kunden einladen.' }, 403)
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Die Angaben konnten nicht gelesen werden.' }, 400)
  }

  const payload = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const email = typeof payload.email === 'string' ? payload.email.trim() : ''
  const projectId = typeof payload.projectId === 'string' ? payload.projectId : ''
  const role = typeof payload.role === 'string' ? payload.role : ''
  const contractsConfirmed = payload.contractsConfirmed === true

  if (!email || !email.includes('@') || !projectId || !role) {
    return json({ error: 'Bitte Projekt, Rolle und E-Mail angeben.' }, 400)
  }

  const project = await supabase.from('projects').select('company_id').eq('id', projectId).maybeSingle()
  if (!project.data?.company_id) {
    return json({ error: 'Projekt konnte nicht gefunden werden.' }, 404)
  }

  const probe = await supabase.from('invitations').select('contracts_confirmed_at').limit(1)
  const schemaReady = !probe.error || !isMissingInviteContractsColumn(probe.error)

  const checked = validateCustomerInviteContracts({
    projectId,
    contractsConfirmed,
    schemaReady,
  })
  if (!checked.ok) return json({ error: checked.error }, 400)

  const insertPayload: Record<string, unknown> = {
    email,
    company_id: project.data.company_id,
    project_id: projectId,
    role,
  }
  if (schemaReady) {
    insertPayload.contracts_confirmed_at = new Date().toISOString()
    insertPayload.contracts_confirmed_by = user.id
  }

  const inserted = await supabase.from('invitations').insert(insertPayload).select('token').single()
  if (inserted.error || !inserted.data) {
    if (inserted.error && isMissingInviteContractsColumn(inserted.error)) {
      const fallback = await supabase
        .from('invitations')
        .insert({
          email,
          company_id: project.data.company_id,
          project_id: projectId,
          role,
        })
        .select('token')
        .single()
      if (fallback.error || !fallback.data) {
        return json({ error: 'Einladung konnte nicht angelegt werden.' }, 500)
      }
      return json({ ok: true, token: fallback.data.token, schemaReady: false })
    }
    return json({ error: 'Einladung konnte nicht angelegt werden.' }, 500)
  }

  return json({ ok: true, token: inserted.data.token, schemaReady })
}
