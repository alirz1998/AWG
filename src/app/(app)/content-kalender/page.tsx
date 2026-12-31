import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import Link from 'next/link'
import AnsichtRedirect from '@/components/AnsichtRedirect'
import ContentKalender from '@/components/ContentKalender'
import { ContentKalenderSkeleton } from '@/components/PortalSkeleton'
import { ensureSignedIn, loadContentCalendar, parseMonthParam, parseWeekParam } from '@/lib/content-kalender'
import {
  contentKalenderHref,
  parseAnsicht,
  type ContentCalendarPayload,
} from '@/lib/content-kalender-types'
import { viennaMondayKey } from '@/lib/metricool-model'
import { userCanAccessContentKalender } from '@/lib/content-kalender-access-server'

type ContentKalenderSearchParams = Promise<{
  month?: string
  week?: string
  companyId?: string
  ansicht?: string
  refresh?: string
  hinweis?: string
}>

export default function ContentKalenderPage({
  searchParams,
}: {
  searchParams: ContentKalenderSearchParams
}) {
  return (
    <Suspense fallback={<ContentKalenderSkeleton />}>
      <ContentKalenderPageInner searchParams={searchParams} />
    </Suspense>
  )
}

async function ContentKalenderPageInner({
  searchParams,
}: {
  searchParams: ContentKalenderSearchParams
}) {
  if (!(await ensureSignedIn())) redirect('/login')
  if (!(await userCanAccessContentKalender())) redirect('/dashboard')

  const params = await searchParams
  const ansicht = parseAnsicht(params.ansicht)
  if (!ansicht) {
    return (
      <AnsichtRedirect
        month={params.month}
        week={params.week}
        companyId={params.companyId}
        hinweis={params.hinweis}
      />
    )
  }

  const weekParsed = parseWeekParam(params.week)

  if (ansicht === 'woche' && !weekParsed.ok) {
    return (
      <ParamError>
        Die Woche muss ein Datum im Format YYYY-MM-DD sein.{' '}
        <Link href={contentKalenderHref({ ansicht: 'woche' })} className="underline">
          Zur aktuellen Woche
        </Link>
      </ParamError>
    )
  }

  const monday = ansicht === 'woche' && weekParsed.ok ? (weekParsed.monday ?? viennaMondayKey()) : null
  if (ansicht === 'woche' && params.week && monday && params.week !== monday) {
    redirect(
      contentKalenderHref({
        month: monday.slice(0, 7),
        week: monday,
        companyId: params.companyId,
        ansicht,
        hinweis: params.hinweis,
      }),
    )
  }

  const parsed = parseMonthParam(monday ? monday.slice(0, 7) : params.month)
  if (!parsed.ok) {
    return (
      <ParamError>
        Der Monat muss das Format YYYY-MM haben.{' '}
        <Link href="/content-kalender" className="underline">
          Zum aktuellen Monat
        </Link>
      </ParamError>
    )
  }

  if (params.refresh === '1') {
    const refreshed = await loadContentCalendar({
      month: parsed.month,
      companyId: params.companyId,
      refresh: true,
      weekMonday: monday,
    })
    if (refreshed.unauthorized) redirect('/login')
    if (refreshed.payload.unavailable || refreshed.payload.clientBrandsDisabled) redirect('/content-kalender')
    redirect(
      contentKalenderHref({
        month: monday ? monday.slice(0, 7) : parsed.month,
        week: monday,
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
    weekMonday: monday,
  })
  if (loaded.unauthorized) redirect('/login')

  if (loaded.payload.clientBrandsDisabled) {
    return (
      <div className="mx-auto max-w-3xl px-3 py-8 sm:px-8">
        <Link href="/dashboard" className="text-sm text-white/60 underline">
          ← Zurück zur Übersicht
        </Link>
        <h1 className="mb-3 mt-4 text-2xl font-light">Content-Kalender</h1>
        <p className="rounded-2xl bg-[var(--card)] px-4 py-4 text-sm leading-relaxed text-white/80">
          Metricool-Kundenmarken sind derzeit deaktiviert. Der Content-Kalender für externe Kundenkonten bleibt
          ausgeschaltet, bis die Freigabe vorliegt.
        </p>
      </div>
    )
  }

  if (loaded.payload.unavailable) {
    return (
      <div className="mx-auto max-w-3xl px-3 py-8 sm:px-8">
        <Link href="/dashboard" className="text-sm text-white/60 underline">
          ← Zurück zur Übersicht
        </Link>
        <h1 className="mb-3 mt-4 text-2xl font-light">Content-Kalender</h1>
        <p className="rounded-2xl bg-[var(--card)] px-4 py-4 text-sm leading-relaxed text-white/80">
          Der Content-Kalender ist für Kundinnen und Kunden mit Social-Media-Betreuung oder einer verknüpften
          Metricool-Marke verfügbar. Für dieses Konto ist derzeit keine Social-Media-Betreuung hinterlegt.
        </p>
      </div>
    )
  }

  return (
    <div>
      <div className="mx-auto max-w-3xl px-3 pt-4 sm:px-8">
        <h1 className="text-2xl font-light" data-tour="kalender">
          Content-Kalender
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]" data-tour="freigabe">
          Beiträge freigeben oder eine Änderung wünschen.
        </p>
      </div>
      <ContentKalender payload={loaded.payload} ansicht={ansicht} week={monday} hinweis={params.hinweis ?? null} />
    </div>
  )
}

function refreshHinweis(payload: ContentCalendarPayload): string | null {
  if (payload.demo || !payload.linked || !payload.configured) return null
  if (payload.refreshLimited) return 'warte'
  if (payload.quotaLimited) return 'kontingent'
  if (payload.error) return 'fehler'
  if (payload.fromCache) return null
  return 'neu'
}

function ParamError({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-3 py-8 sm:px-8">
      <Link href="/dashboard" className="text-sm text-white/60 underline">
        ← Zurück zum Dashboard
      </Link>
      <h1 className="mb-3 mt-4 text-2xl font-light">Content-Kalender</h1>
      <p className="rounded-2xl bg-[var(--card)] px-4 py-4 text-sm text-white/80">{children}</p>
    </div>
  )
}
