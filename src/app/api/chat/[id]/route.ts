import { NextResponse } from 'next/server'
import {
  hideOrDeleteChatConversation,
  loadChatThread,
  markChatRead,
  requireChatActor,
  sendChatMessage,
} from '@/lib/customer-chat-server'
import { clientIp, rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

const PRIVATE = { 'Cache-Control': 'private, no-store' }

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireChatActor()
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status, headers: PRIVATE })
  }
  const { id } = await context.params
  const thread = await loadChatThread(access.actor, id)
  if (!thread.ok) {
    return NextResponse.json({ error: thread.error }, { status: thread.status, headers: PRIVATE })
  }
  await markChatRead(access.actor, id).catch(() => undefined)
  return NextResponse.json(thread, { headers: PRIVATE })
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireChatActor()
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status, headers: PRIVATE })
  }

  const burst = rateLimit(`chat-send:${access.actor.userId}:${clientIp(request)}`, 20, 60_000)
  if (!burst.ok) {
    return NextResponse.json(
      { error: 'Zu viele Nachrichten. Bitte warte einen Moment.' },
      { status: 429, headers: { ...PRIVATE, 'Retry-After': String(burst.retryAfterSec) } },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400, headers: PRIVATE })
  }

  const { id } = await context.params
  const text = body && typeof body === 'object' ? (body as { body?: unknown }).body : undefined
  const sent = await sendChatMessage(access.actor, id, text)
  if (!sent.ok) {
    return NextResponse.json({ error: sent.error }, { status: sent.status, headers: PRIVATE })
  }
  return NextResponse.json({ message: sent.message }, { headers: PRIVATE })
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireChatActor()
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status, headers: PRIVATE })
  }

  const burst = rateLimit(`chat-hide:${access.actor.userId}:${clientIp(request)}`, 20, 60_000)
  if (!burst.ok) {
    return NextResponse.json(
      { error: 'Zu viele Löschversuche. Bitte warte einen Moment.' },
      { status: 429, headers: { ...PRIVATE, 'Retry-After': String(burst.retryAfterSec) } },
    )
  }

  const { id } = await context.params
  const removed = await hideOrDeleteChatConversation(access.actor, id)
  if (!removed.ok) {
    return NextResponse.json({ error: removed.error }, { status: removed.status, headers: PRIVATE })
  }
  return NextResponse.json({ ok: true, deleted: removed.deleted }, { headers: PRIVATE })
}
