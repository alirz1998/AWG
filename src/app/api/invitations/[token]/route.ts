import { NextResponse } from 'next/server'
import { loadInvitationPreview } from '@/lib/invitations-server'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params
  if (!UUID.test(token)) {
    return NextResponse.json({ error: 'Einladung ungültig.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  }

  const preview = await loadInvitationPreview(token)
  if (!preview) {
    return NextResponse.json({ error: 'Einladung nicht gefunden.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } })
  }

  return NextResponse.json(preview, { headers: { 'Cache-Control': 'no-store' } })
}
