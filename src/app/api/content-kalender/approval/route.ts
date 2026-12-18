import { NextResponse } from 'next/server'
import { parseApprovalWrite } from '@/lib/content-approvals'
import { saveContentApproval } from '@/lib/content-kalender'
import { clientIp, rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const ip = clientIp(request)
  const burst = rateLimit(`approval:${ip}`, 40, 60_000)
  if (!burst.ok) {
    return NextResponse.json(
      { error: 'Zu viele Anfragen. Bitte warte einen Moment.' },
      { status: 429, headers: { ...PRIVATE, 'Retry-After': String(burst.retryAfterSec) } },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400, headers: PRIVATE })
  }

  const parsed = parseApprovalWrite(body)
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: PRIVATE })
  }

  const saved = await saveContentApproval(parsed.value)
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: saved.status, headers: PRIVATE })
  }
  return NextResponse.json({ approval: saved.approval }, { headers: PRIVATE })
}

const PRIVATE = { 'Cache-Control': 'private, no-store' }
