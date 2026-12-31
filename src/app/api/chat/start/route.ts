import { NextResponse } from 'next/server'
import { isChatKind } from '@/lib/customer-chat'
import { loadChatStartOptions, loadCompanyPeople, requireChatActor, startChatConversation } from '@/lib/customer-chat-server'
import { clientIp, rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

const PRIVATE = { 'Cache-Control': 'private, no-store' }

export async function GET(request: Request) {
  const access = await requireChatActor()
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status, headers: PRIVATE })
  }

  const companyId = new URL(request.url).searchParams.get('companyId')?.trim() ?? ''
  if (companyId) {
    const people = await loadCompanyPeople(access.actor, companyId)
    return NextResponse.json({ people }, { headers: PRIVATE })
  }

  const options = await loadChatStartOptions(access.actor)
  return NextResponse.json(options, { headers: PRIVATE })
}

export async function POST(request: Request) {
  const access = await requireChatActor()
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status, headers: PRIVATE })
  }

  const burst = rateLimit(`chat-start:${access.actor.userId}:${clientIp(request)}`, 20, 60_000)
  if (!burst.ok) {
    return NextResponse.json(
      { error: 'Zu viele neue Unterhaltungen. Bitte warte einen Moment.' },
      { status: 429, headers: { ...PRIVATE, 'Retry-After': String(burst.retryAfterSec) } },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400, headers: PRIVATE })
  }

  const record = body && typeof body === 'object' ? (body as { kind?: unknown; companyId?: unknown; otherUserId?: unknown }) : {}
  if (!isChatKind(record.kind)) {
    return NextResponse.json({ error: 'Unbekannte Unterhaltungsart.' }, { status: 400, headers: PRIVATE })
  }

  const started = await startChatConversation(access.actor, {
    kind: record.kind,
    companyId: typeof record.companyId === 'string' ? record.companyId : null,
    otherUserId: typeof record.otherUserId === 'string' ? record.otherUserId : null,
  })
  if (!started.ok) {
    return NextResponse.json({ error: started.error }, { status: started.status, headers: PRIVATE })
  }
  return NextResponse.json({ conversationId: started.conversationId }, { headers: PRIVATE })
}
