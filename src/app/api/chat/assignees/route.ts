import { NextResponse } from 'next/server'
import { loadCompanyAssignees, requireChatActor, saveCompanyAssignees } from '@/lib/customer-chat-server'

export const dynamic = 'force-dynamic'

const PRIVATE = { 'Cache-Control': 'private, no-store' }

export async function GET(request: Request) {
  const access = await requireChatActor()
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status, headers: PRIVATE })
  }
  if (!access.actor.isInternalStaff) {
    return NextResponse.json({ error: 'Kein Zugriff.' }, { status: 403, headers: PRIVATE })
  }
  const companyId = new URL(request.url).searchParams.get('companyId')?.trim() ?? ''
  const loaded = await loadCompanyAssignees(companyId)
  return NextResponse.json(loaded, { headers: PRIVATE })
}

export async function PUT(request: Request) {
  const access = await requireChatActor()
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status, headers: PRIVATE })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400, headers: PRIVATE })
  }

  const record = body && typeof body === 'object' ? (body as { companyId?: unknown; userIds?: unknown }) : {}
  const companyId = typeof record.companyId === 'string' ? record.companyId : ''
  const userIds = Array.isArray(record.userIds) ? record.userIds.filter((id): id is string => typeof id === 'string') : []
  const saved = await saveCompanyAssignees(access.actor, companyId, userIds)
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: saved.status, headers: PRIVATE })
  }
  return NextResponse.json({ ok: true }, { headers: PRIVATE })
}
