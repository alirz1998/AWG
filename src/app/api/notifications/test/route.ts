import { NextResponse } from 'next/server'
import { createTestNotification, requireNotificationStaff } from '@/lib/notifications-server'
import { clientIp, rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const PRIVATE = { 'Cache-Control': 'private, no-store' }

export async function POST(request: Request) {
  const access = await requireNotificationStaff()
  if (!access.ok) {
    return NextResponse.json(
      { error: access.status === 401 ? 'Nicht angemeldet.' : 'Kein Zugriff.' },
      { status: access.status, headers: PRIVATE },
    )
  }

  const burst = rateLimit(`notify-test:${access.userId}:${clientIp(request)}`, 8, 60_000)
  if (!burst.ok) {
    return NextResponse.json(
      { error: 'Zu viele Test-Benachrichtigungen. Bitte warte einen Moment.' },
      { status: 429, headers: { ...PRIVATE, 'Retry-After': String(burst.retryAfterSec) } },
    )
  }

  const created = await createTestNotification(access.userId)
  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: created.status, headers: PRIVATE })
  }
  return NextResponse.json({ notification: created.notification }, { headers: PRIVATE })
}
