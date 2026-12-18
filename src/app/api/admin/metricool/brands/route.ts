import { NextResponse, type NextRequest } from 'next/server'
import { requireMetricoolStaff } from '@/lib/content-kalender'
import { listMetricoolBrands } from '@/lib/metricool'

export async function GET(request: NextRequest) {
  let access: Awaited<ReturnType<typeof requireMetricoolStaff>>
  try {
    access = await requireMetricoolStaff()
  } catch {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401, headers: PRIVATE })
  }
  if (!access.ok) {
    const message = access.status === 401 ? 'Nicht angemeldet.' : 'Kein Zugriff.'
    return NextResponse.json({ error: message }, { status: access.status, headers: PRIVATE })
  }

  const refresh = request.nextUrl.searchParams.get('refresh') === '1'
  const result = await listMetricoolBrands({ refresh })
  return NextResponse.json(result, { headers: PRIVATE })
}

const PRIVATE = { 'Cache-Control': 'private, no-store' }
