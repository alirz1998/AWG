import { redirect } from 'next/navigation'
import ContentKalender from '@/components/ContentKalender'
import { ensureSignedIn, loadContentCalendar, parseMonthParam } from '@/lib/content-kalender'
import { contentKalenderHref, type CalendarAnsicht, type ContentCalendarPayload } from '@/lib/content-kalender-types'
import Link from 'next/link'

export default async function ContentKalenderPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; companyId?: string; ansicht?: string; refresh?: string; hinweis?: string }>
}) {
  if (!(await ensureSignedIn())) redirect('/login')

  const params = await searchParams
  const parsed = parseMonthParam(params.month)
  const ansicht: CalendarAnsicht = params.ansicht === 'liste' ? 'liste' : 'monat'

  if (!parsed.ok) {
    return (
      <div className="mx-auto max-w-3xl px-3 py-8 sm:px-8">
        <Link href="/dashboard" className="text-sm text-white/60 underline">
          ← Zurück zum Dashboard
        </Link>
        <h1 className="mb-3 mt-4 text-2xl font-light">Content-Kalender</h1>
        <p className="rounded-2xl bg-[var(--card)] px-4 py-4 text-sm text-white/80">
          Der Monat muss das Format YYYY-MM haben.{' '}
          <Link href="/content-kalender" className="underline">
            Zum aktuellen Monat
          </Link>
        </p>
      </div>
    )
  }

  if (params.refresh === '1') {
    const refreshed = await loadContentCalendar({
      month: parsed.month,
      companyId: params.companyId,
      refresh: true,
    })
    if (refreshed.unauthorized) redirect('/login')
    redirect(
      contentKalenderHref({
        month: parsed.month,
        companyId: refreshed.payload.selectedCompanyId,
        ansicht,
        hinweis: refreshHinweis(refreshed.payload),
      }),
    )
  }

  const loaded = await loadContentCalendar({
    month: parsed.month,
    companyId: params.companyId,
    refresh: false,
  })
  if (loaded.unauthorized) redirect('/login')

  return <ContentKalender payload={loaded.payload} ansicht={ansicht} hinweis={params.hinweis ?? null} />
}

function refreshHinweis(payload: ContentCalendarPayload): string | null {
  if (payload.demo || !payload.linked || !payload.configured) return null
  if (payload.refreshLimited) return 'warte'
  if (payload.quotaLimited) return 'kontingent'
  if (payload.error) return 'fehler'
  if (payload.fromCache) return null
  return 'neu'
}
