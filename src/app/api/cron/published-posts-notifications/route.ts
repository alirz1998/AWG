import { NextResponse } from 'next/server'
import { cronBearerAuthorized } from '@/lib/notifications'
import { syncPublishedPostNotifications } from '@/lib/notifications-server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const PRIVATE = { 'Cache-Control': 'private, no-store' }

export async function GET(request: Request) {
  return run(request)
}

export async function POST(request: Request) {
  return run(request)
}

async function run(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) {
    return NextResponse.json(
      { error: 'Der Cron-Schlüssel ist noch nicht gesetzt.' },
      { status: 503, headers: PRIVATE },
    )
  }
  if (!cronBearerAuthorized(request.headers.get('authorization'), secret)) {
    return NextResponse.json({ error: 'Kein Zugriff.' }, { status: 401, headers: PRIVATE })
  }

  const result = await syncPublishedPostNotifications({ force: true })
  return NextResponse.json(result, { headers: PRIVATE })
}
