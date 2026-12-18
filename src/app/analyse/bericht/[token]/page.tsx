import type { Metadata } from 'next'
import { connection } from 'next/server'
import MarketingReport from '@/components/MarketingReport'
import { getPublicReport } from '@/lib/marketing-leads-db'
import { rateLimit } from '@/lib/rate-limit'
import { headers } from 'next/headers'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Deine Marketinganalyse | AWG',
  robots: { index: false, follow: false },
}

export default async function AnalyseBerichtPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ hinweis?: string }>
}) {
  await connection()
  const { token } = await params
  const { hinweis } = await searchParams
  const headerStore = await headers()
  const ip = headerStore.get('x-forwarded-for')?.split(',')[0]?.trim() || headerStore.get('x-real-ip') || 'unknown'
  const limit = rateLimit(`analyse:report:${ip}`, 120, 10 * 60_000)

  if (!limit.ok) {
    return <Message title="Kurz warten" text="Zu viele Abrufe. Bitte versuch es in ein paar Minuten noch einmal." />
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return <Message title="Noch nicht eingerichtet" text="Die Auswertung kann serverseitig noch nicht geladen werden." />
  }

  let report: Awaited<ReturnType<typeof getPublicReport>> = null
  let failed = false
  try {
    report = await getPublicReport(token)
  } catch {
    failed = true
  }

  if (failed) {
    return <Message title="Gerade nicht erreichbar" text="Die Auswertung kann gerade nicht geladen werden. Bitte versuch es gleich noch einmal." />
  }
  if (!report) {
    return <Message title="Link unbekannt" text="Diese Auswertung gibt es nicht oder der Link ist unvollständig." />
  }

  const notice = hinweis === 'mail' || hinweis === 'mailfehler' ? hinweis : null
  return (
    <MarketingReport
      companyName={report.companyName}
      analysis={report.analysis}
      notice={notice}
      websiteCheck={report.websiteCheck}
    />
  )
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <div className="rounded-3xl bg-[var(--card)] p-8 text-center shadow-sm">
        <h1 className="text-2xl font-light">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/75">{text}</p>
      </div>
    </div>
  )
}
