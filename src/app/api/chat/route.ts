import { NextResponse } from 'next/server'
import { listChatInbox, requireChatActor } from '@/lib/customer-chat-server'

export const dynamic = 'force-dynamic'

const PRIVATE = { 'Cache-Control': 'private, no-store' }

export async function GET() {
  const access = await requireChatActor()
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status, headers: PRIVATE })
  }
  const inbox = await listChatInbox(access.actor)
  return NextResponse.json(inbox, { headers: PRIVATE })
}
