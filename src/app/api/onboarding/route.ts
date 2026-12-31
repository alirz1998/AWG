import { NextResponse } from 'next/server'
import { getOnboardingView, saveOnboardingProgress } from '@/lib/onboarding-server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const view = await getOnboardingView()
  return NextResponse.json(view, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Die Angaben konnten nicht gelesen werden.' }, { status: 400 })
  }
  const action = body && typeof body === 'object' && 'action' in body ? (body as { action?: unknown }).action : null
  if (action !== 'advance' && action !== 'back' && action !== 'skip' && action !== 'restart' && action !== 'resume') {
    return NextResponse.json({ error: 'Unbekannte Aktion.' }, { status: 400 })
  }
  const result = await saveOnboardingProgress(action)
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }
  return NextResponse.json({ ok: true, record: result.record })
}
