import { NextResponse } from 'next/server'
import {
  INVITE_MESSAGES,
  inviteUserMetadata,
  isExistingAuthUserError,
  isInvitationToken,
  parseInviteRegistrationInput,
  validateInvitationForRegistration,
} from '@/lib/invitation-registration'
import { assignInvitationToUser, findAuthUserIdByEmail, loadInvitationRecord } from '@/lib/invitations-server'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const ip = clientIp(request)
  const limit = rateLimit(`invite:register:${ip}`, 12, 10 * 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Zu viele Versuche. Bitte warte einen Moment.' },
      { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(limit.retryAfterSec) } },
    )
  }

  const { token } = await context.params
  if (!isInvitationToken(token)) return json({ error: INVITE_MESSAGES.invalid }, 400)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Die Angaben konnten nicht gelesen werden.' }, 400)
  }

  const payload = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const parsed = parseInviteRegistrationInput({
    token,
    email: payload.email,
    password: payload.password,
    firstName: payload.firstName ?? payload.vorname ?? payload.first_name,
    lastName: payload.lastName ?? payload.nachname ?? payload.last_name,
  })
  if (!parsed.ok) return json({ error: parsed.error }, 400)

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return json({ error: INVITE_MESSAGES.unavailable }, 503)
  }

  const invite = await loadInvitationRecord(token)
  const checked = validateInvitationForRegistration(invite, parsed.data.email)
  if (!checked.ok) return json({ error: checked.error }, checked.status)

  const existingId = await findAuthUserIdByEmail(checked.invite.email)
  if (existingId) {
    return json({ error: INVITE_MESSAGES.existingUser, code: 'existing_user' }, 409)
  }

  const admin = createServiceClient()
  const created = await admin.auth.admin.createUser({
    email: checked.invite.email.trim(),
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: inviteUserMetadata(parsed.data.firstName, parsed.data.lastName),
  })

  if (created.error || !created.data.user) {
    if (isExistingAuthUserError(created.error)) {
      return json({ error: INVITE_MESSAGES.existingUser, code: 'existing_user' }, 409)
    }
    console.error('Einladungskonto konnte nicht angelegt werden', created.error?.message ?? 'unbekannt')
    return json({ error: INVITE_MESSAGES.failed }, 500)
  }

  const assigned = await assignInvitationToUser({
    token,
    userId: created.data.user.id,
    userEmail: created.data.user.email ?? checked.invite.email,
  })
  if (!assigned.ok) {
    return json({ error: assigned.error }, assigned.status)
  }

  const supabase = await createClient()
  const signedIn = await supabase.auth.signInWithPassword({
    email: created.data.user.email ?? checked.invite.email.trim(),
    password: parsed.data.password,
  })
  if (signedIn.error || !signedIn.data.session) {
    console.error('Anmeldung nach Einladung fehlgeschlagen', signedIn.error?.message ?? 'keine Session')
    return json({ ok: true, redirect: '/login', notice: INVITE_MESSAGES.assignedLogin })
  }

  return json({ ok: true, redirect: '/dashboard' })
}
