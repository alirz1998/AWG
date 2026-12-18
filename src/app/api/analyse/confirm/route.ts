import { NextResponse } from 'next/server'
import { confirmMarketingLead } from '@/lib/marketing-leads-db'
import { clientIp, rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

export async function POST(request: Request) {
  const ip = clientIp(request)
  const limit = rateLimit(`analyse:confirm:${ip}`, 30, 10 * 60_000)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Zu viele Versuche. Bitte warte einen Moment.' },
      { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(limit.retryAfterSec) } }
    )
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return json({ error: 'Die Bestätigung ist serverseitig noch nicht eingerichtet.' }, 503)
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Der Link konnte nicht gelesen werden.' }, 400)
  }

  const token = body && typeof body === 'object' && 'token' in body ? (body as { token?: unknown }).token : null
  if (typeof token !== 'string') {
    return json({ error: 'Der Bestätigungslink ist ungültig.' }, 400)
  }

  try {
    const confirmed = await confirmMarketingLead(token)
    if (!confirmed) return json({ error: 'Dieser Bestätigungslink ist ungültig.' }, 404)
    return json({
      ok: true,
      reportUrl: `/analyse/bericht/${confirmed.reportToken}`,
      alreadyConfirmed: confirmed.alreadyConfirmed,
    })
  } catch (error) {
    console.error('Marketinganalyse bestätigen fehlgeschlagen', error instanceof Error ? error.message : 'unbekannt')
    return json({ error: 'Die Bestätigung konnte gerade nicht gespeichert werden.' }, 500)
  }
}
