import { NextResponse, type NextRequest } from 'next/server'
import { ensureSignedIn, loadContentCalendar, parseMonthParam, parseWeekParam } from '@/lib/content-kalender'

export async function GET(request: NextRequest) {
  if (!(await ensureSignedIn())) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401, headers: PRIVATE })
  }

  const weekParsed = parseWeekParam(request.nextUrl.searchParams.get('week'))
  if (!weekParsed.ok) {
    return NextResponse.json(
      { error: 'Die Woche muss ein Datum im Format YYYY-MM-DD sein.' },
      { status: 400, headers: PRIVATE },
    )
  }

  const parsed = parseMonthParam(
    weekParsed.monday ? weekParsed.monday.slice(0, 7) : request.nextUrl.searchParams.get('month'),
  )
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
    weekMonday: weekParsed.monday,
  })
  if (loaded.unauthorized) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401, headers: PRIVATE })
  }
  if (loaded.payload.clientBrandsDisabled) {
    return NextResponse.json(
      { error: 'Metricool-Kundenmarken sind derzeit deaktiviert.' },
      { status: 403, headers: PRIVATE },
    )
  }
  if (loaded.payload.unavailable) {
    return NextResponse.json(
      { error: 'Der Content-Kalender ist für dieses Konto nicht freigeschaltet.' },
      { status: 403, headers: PRIVATE },
    )
  }
  return NextResponse.json(loaded.payload, { headers: PRIVATE })
}

const PRIVATE = { 'Cache-Control': 'private, no-store' }
