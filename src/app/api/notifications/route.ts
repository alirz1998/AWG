import { NextResponse } from 'next/server'
import {
  listOwnNotifications,
  markNotificationsRead,
  requireNotificationUser,
  syncPublishedPostNotifications,
} from '@/lib/notifications-server'

export const dynamic = 'force-dynamic'

const PRIVATE = { 'Cache-Control': 'private, no-store' }

export async function GET() {
  const access = await requireNotificationUser()
  if (!access.ok) {
    return NextResponse.json(
      { error: access.status === 401 ? 'Nicht angemeldet.' : 'Kein Zugriff.' },
      { status: access.status, headers: PRIVATE },
    )
  }

  if (access.staff) {
    await syncPublishedPostNotifications().catch(() => undefined)
  }
  const listed = await listOwnNotifications(access.userId)
  return NextResponse.json(listed, { headers: PRIVATE })
}

export async function PATCH(request: Request) {
  const access = await requireNotificationUser()
  if (!access.ok) {
    return NextResponse.json(
      { error: access.status === 401 ? 'Nicht angemeldet.' : 'Kein Zugriff.' },
      { status: access.status, headers: PRIVATE },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400, headers: PRIVATE })
  }

  const record = body && typeof body === 'object' ? (body as { id?: unknown; all?: unknown }) : {}
  const all = record.all === true
  const id = typeof record.id === 'string' ? record.id.trim() : ''
  const marked = await markNotificationsRead(access.userId, all ? { all: true } : { id })
  if (!marked.ok) {
    return NextResponse.json({ error: marked.error }, { status: marked.status, headers: PRIVATE })
  }
  return NextResponse.json({ ok: true }, { headers: PRIVATE })
}
