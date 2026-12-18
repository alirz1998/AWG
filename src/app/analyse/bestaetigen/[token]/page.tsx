import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { headers } from 'next/headers'
import { confirmMarketingLead } from '@/lib/marketing-leads-db'
import { rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'E-Mail bestätigt | AWG',
  robots: { index: false, follow: false },
}

export default async function AnalyseBestaetigenPage({ params }: { params: Promise<{ token: string }> }) {
  await connection()
  const { token } = await params
  const headerStore = await headers()
  const ip = headerStore.get('x-forwarded-for')?.split(',')[0]?.trim() || headerStore.get('x-real-ip') || 'unknown'
  const limit = rateLimit(`analyse:confirm-page:${ip}`, 30, 10 * 60_000)

  if (!limit.ok) {
    return <Card title="Kurz warten" text="Zu viele Versuche. Bitte öffne den Link in ein paar Minuten noch einmal." />
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return <Card title="Noch nicht eingerichtet" text="Die Bestätigung kann serverseitig noch nicht gespeichert werden." />
  }

  let confirmed: Awaited<ReturnType<typeof confirmMarketingLead>> = null
  let failed = false
  try {
    confirmed = await confirmMarketingLead(token)
  } catch {
    failed = true
  }

  if (failed) {
    return <Card title="Gerade nicht möglich" text="Die Bestätigung konnte nicht gespeichert werden. Bitte öffne den Link noch einmal." />
  }
  if (!confirmed) {
    return <Card title="Link ungültig" text="Dieser Bestätigungslink ist ungültig." />
  }

  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <div className="rounded-3xl bg-[var(--card)] p-8 text-center shadow-sm">
        <h1 className="text-2xl font-light">{confirmed.alreadyConfirmed ? 'E-Mail ist bestätigt' : 'E-Mail bestätigt'}</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/75">
          Die E-Mail für {confirmed.companyName} ist bestätigt. Die Auswertung bleibt unter dem Link gespeichert.
        </p>
        {confirmed.newsletterOptIn && (
          <p className="mt-3 text-sm leading-relaxed text-white/75">
            Dein Einverständnis für Marketing-Tipps und den Newsletter von AWG ist bestätigt. Abmelden kannst du dich jederzeit.
          </p>
        )}
        <Link
          href={`/analyse/bericht/${confirmed.reportToken}`}
          className="mt-6 inline-block rounded-full bg-[var(--field)] px-5 py-3 text-sm font-medium text-white transition active:scale-95 active:brightness-90"
        >
          Zur Marketinganalyse
        </Link>
      </div>
    </div>
  )
}

function Card({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <div className="rounded-3xl bg-[var(--card)] p-8 text-center shadow-sm">
        <h1 className="text-2xl font-light">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/75">{text}</p>
      </div>
    </div>
  )
}
