import { NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth-session'
import { loadInvitationPreview } from '@/lib/invitations-server'
import { publicAppOrigin } from '@/lib/email/layout'
import { sendInvitationEmail } from '@/lib/resend-mail'
import { createClient } from '@/lib/supabase/server'
import { userIsAwgStaff } from '@/lib/view-as-server'
import { getUserProjectRoles } from '@/lib/auth-session'
import { rolesIndicateStaff } from '@/lib/portal-shell-resolve'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function POST(request: Request) {
  const user = await getAuthUser()
  if (!user) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }

  const supabase = await createClient()
  const staff = (await userIsAwgStaff(supabase, user.id)) || rolesIndicateStaff(await getUserProjectRoles())
  if (!staff) {
    return NextResponse.json({ error: 'Nur AWG-Team darf Einladungen senden.' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400 })
  }

  const token = body && typeof body === 'object' && 'token' in body ? (body as { token?: unknown }).token : null
  if (typeof token !== 'string' || !UUID.test(token)) {
    return NextResponse.json({ error: 'Einladung ungültig.' }, { status: 400 })
  }

  const preview = await loadInvitationPreview(token)
  if (!preview) {
    return NextResponse.json({ error: 'Einladung nicht gefunden.' }, { status: 404 })
  }
  if (preview.accepted || preview.expired) {
    return NextResponse.json({ error: 'Diese Einladung ist nicht mehr offen.' }, { status: 409 })
  }

  const origin = publicAppOrigin(new URL(request.url).origin)
  const delivery = await sendInvitationEmail({
    to: preview.email,
    inviteUrl: `${origin}/einladung/${token}`,
    kind: preview.kind,
    companyName: preview.companyName,
    projectLabel: preview.projectLabel,
    roleLabel: preview.roleLabel,
    origin,
  })

  return NextResponse.json({ ok: true, delivery, inviteUrl: `${origin}/einladung/${token}` })
}
