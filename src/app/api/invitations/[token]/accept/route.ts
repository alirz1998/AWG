import { NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth-session'
import { INVITE_MESSAGES, isInvitationToken } from '@/lib/invitation-registration'
import { assignInvitationToUser } from '@/lib/invitations-server'
import { clientIp, rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const ip = clientIp(request)
  const limit = rateLimit(`invite:accept:${ip}`, 20, 10 * 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Zu viele Versuche. Bitte warte einen Moment.' },
      { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(limit.retryAfterSec) } },
    )
  }

  const user = await getAuthUser()
  if (!user?.email) return json({ error: 'Bitte melde dich an, um die Einladung anzunehmen.' }, 401)

  const { token } = await context.params
  if (!isInvitationToken(token)) return json({ error: INVITE_MESSAGES.invalid }, 400)

  const assigned = await assignInvitationToUser({
    token,
    userId: user.id,
    userEmail: user.email,
  })
  if (!assigned.ok) return json({ error: assigned.error }, assigned.status)

  return json({ ok: true, redirect: '/dashboard' })
}
