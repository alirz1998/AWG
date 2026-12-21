import { NextResponse } from 'next/server'
import { deletePushSubscription, requireNotificationStaff, savePushSubscription } from '@/lib/notifications-server'
import { vapidConfig, vapidPublicKey } from '@/lib/web-push'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const PRIVATE = { 'Cache-Control': 'private, no-store' }

export async function GET() {
  const access = await requireNotificationStaff()
  if (!access.ok) {
    return NextResponse.json(
      { error: access.status === 401 ? 'Nicht angemeldet.' : 'Kein Zugriff.' },
      { status: access.status, headers: PRIVATE },
    )
  }

  const configured = Boolean(vapidConfig())
  return NextResponse.json(
    {
      configured,
      publicKey: configured ? vapidPublicKey() : null,
    },
    { headers: PRIVATE },
  )
}

export async function POST(request: Request) {
  const access = await requireNotificationStaff()
  if (!access.ok) {
    return NextResponse.json(
      { error: access.status === 401 ? 'Nicht angemeldet.' : 'Kein Zugriff.' },
      { status: access.status, headers: PRIVATE },
    )
  }
  if (!vapidConfig()) {
    return NextResponse.json(
      { error: 'Handy-Push ist noch nicht konfiguriert.' },
      { status: 503, headers: PRIVATE },
    )
  }

  const parsed = parseSubscription(await readJson(request))
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: PRIVATE })
  }

  const saved = await savePushSubscription(access.userId, {
    ...parsed.value,
    userAgent: request.headers.get('user-agent')?.slice(0, 400) ?? null,
  })
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: saved.status, headers: PRIVATE })
  }
  return NextResponse.json({ ok: true }, { headers: PRIVATE })
}

export async function DELETE(request: Request) {
  const access = await requireNotificationStaff()
  if (!access.ok) {
    return NextResponse.json(
      { error: access.status === 401 ? 'Nicht angemeldet.' : 'Kein Zugriff.' },
      { status: access.status, headers: PRIVATE },
    )
  }

  const parsed = parseEndpoint(await readJson(request))
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: PRIVATE })
  }
  const removed = await deletePushSubscription(access.userId, parsed.endpoint)
  if (!removed.ok) {
    return NextResponse.json({ error: removed.error }, { status: removed.status, headers: PRIVATE })
  }
  return NextResponse.json({ ok: true }, { headers: PRIVATE })
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

function parseSubscription(
  body: unknown,
): { ok: true; value: { endpoint: string; p256dh: string; auth: string } } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Die Angaben konnten nicht gelesen werden.' }
  const record = body as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
  const endpoint = typeof record.endpoint === 'string' ? record.endpoint.trim() : ''
  const p256dh = typeof record.keys?.p256dh === 'string' ? record.keys.p256dh.trim() : ''
  const auth = typeof record.keys?.auth === 'string' ? record.keys.auth.trim() : ''
  if (endpoint.length < 8 || endpoint.length > 2048) return { ok: false, error: 'Das Push-Abo ist ungültig.' }
  if (p256dh.length < 8 || auth.length < 8) return { ok: false, error: 'Das Push-Abo ist unvollständig.' }
  return { ok: true, value: { endpoint, p256dh, auth } }
}

function parseEndpoint(body: unknown): { ok: true; endpoint: string } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Die Angaben konnten nicht gelesen werden.' }
  const endpoint = typeof (body as { endpoint?: unknown }).endpoint === 'string' ? (body as { endpoint: string }).endpoint.trim() : ''
  if (endpoint.length < 8) return { ok: false, error: 'Das Push-Abo ist ungültig.' }
  return { ok: true, endpoint }
}
