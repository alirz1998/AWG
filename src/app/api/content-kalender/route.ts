import { NextResponse, type NextRequest } from 'next/server'
import { ensureSignedIn, loadContentCalendar, parseMonthParam } from '@/lib/content-kalender'

export async function GET(request: NextRequest) {
  if (!(await ensureSignedIn())) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401, headers: PRIVATE })
  }

  const parsed = parseMonthParam(request.nextUrl.searchParams.get('month'))
  if (!parsed.ok) {
    return NextResponse.json(
      { error: 'Der Monat muss das Format YYYY-MM haben.' },
      { status: 400, headers: PRIVATE },
    )
  }

  const loaded = await loadContentCalendar({
    month: parsed.month,
    companyId: request.nextUrl.searchParams.get('companyId'),
    refresh: request.nextUrl.searchParams.get('refresh') === '1',
  })
  if (loaded.unauthorized) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401, headers: PRIVATE })
  }
  return NextResponse.json(loaded.payload, { headers: PRIVATE })
}

const PRIVATE = { 'Cache-Control': 'private, no-store' }
