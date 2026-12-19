import { AnimatedNumber } from '@/components/DashboardCard'
import type { MarketingAnalysis, PillarResult } from '@/lib/marketing-analysis'
import { WEBSITE_CHECK_INTRO, websiteVerdict, type CheckMark, type WebsiteCheck } from '@/lib/website-check'

const CONTACT_URL = 'https://awgit.at/kontact'

export function ScoreHero({
  score,
  max = 30,
  categoryLabel,
  categorySummary,
}: {
  score: number
  max?: number
  categoryLabel: string
  categorySummary?: string
}) {
  const percent = Math.round((score / max) * 100)
  return (
    <div className="rounded-3xl bg-[var(--card)] p-6 text-center shadow-sm">
      <p className="text-xs uppercase tracking-[0.16em] text-white/60">AWG Marketing-Score</p>
      <p className="mt-2 text-6xl font-light tabular-nums">
        <AnimatedNumber value={score} />
      </p>
      <p className="text-sm text-white/50">
        von {max} · {percent} %
      </p>
      <p className="mx-auto mt-4 inline-block rounded-full bg-[var(--field)] px-4 py-1.5 text-sm">{categoryLabel}</p>
      {categorySummary && <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/75">{categorySummary}</p>}
    </div>
  )
}

export function PillarBars({ pillars }: { pillars: Pick<PillarResult, 'label' | 'score' | 'max'>[] }) {
  return (
    <ul className="space-y-3">
      {pillars.map((pillar) => (
        <li key={pillar.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span>{pillar.label}</span>
            <span className="tabular-nums text-white/70">
              {pillar.score}/{pillar.max}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-white"
              style={{ width: `${Math.max(0, Math.min(100, (pillar.score / pillar.max) * 100))}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function MarketingReport({
  companyName,
  analysis,
  notice,
  websiteCheck,
}: {
  companyName: string
  analysis: MarketingAnalysis
  notice?: 'mail' | 'mailfehler' | null
  websiteCheck?: WebsiteCheck | null
}) {
  const spot = analysis.blindSpot
  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      {notice === 'mail' && (
        <p className="mb-4 rounded-2xl bg-[var(--card)] px-4 py-3 text-sm leading-relaxed text-white/80">
          Wir haben dir eine E-Mail zur Bestätigung geschickt. Deine Auswertung bleibt unter diesem Link gespeichert.
        </p>
      )}
      {notice === 'mailfehler' && (
        <p className="mb-4 rounded-2xl bg-[var(--card)] px-4 py-3 text-sm leading-relaxed text-white/80">
          Die Bestätigungsmail konnte gerade nicht verschickt werden. Deine Auswertung ist trotzdem bereit und unter diesem Link gespeichert.
        </p>
      )}

      <p className="mb-2 text-sm text-white/60">{companyName}</p>
      <h1 className="mb-6 text-2xl font-light">Eure Marketinganalyse</h1>

      <ScoreHero
        score={analysis.score}
        max={analysis.maxScore}
        categoryLabel={analysis.categoryLabel}
        categorySummary={analysis.categorySummary}
      />

      <section className="mt-4 rounded-3xl bg-[var(--card)] p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-light">Die fünf Säulen</h2>
        <PillarBars pillars={analysis.pillars} />
      </section>

      <section className="mt-4 rounded-3xl bg-[var(--card)] p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.14em] text-white/50">Euer größter blinder Fleck</p>
        <h2 className="mt-2 text-lg font-light">
          {spot.label}{' '}
          <span className="text-white/50">
            {spot.score}/{analysis.pillars[0]?.max ?? 6}
          </span>
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-white/80">{spot.diagnosis}</p>

        <h3 className="mb-3 mt-6 text-sm font-medium">3 Quick-Wins für die nächsten 14 Tage</h3>
        <ol className="space-y-4">
          {spot.quickWins.map((win, index) => (
            <li key={win} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--field)] text-sm">{index + 1}</span>
              <p className="text-sm leading-relaxed text-white/80">{win}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-4 rounded-3xl border border-white/25 bg-[var(--surface)] p-6 shadow-sm">
        <h2 className="text-lg font-light">Zum Mitnehmen & Weiterdenken</h2>
        <ol className="mt-4 space-y-3">
          {spot.reflections.map((question, index) => (
            <li key={question} className="text-sm leading-relaxed">
              <span className="mr-2 text-white/50">{index + 1}.</span>
              {question}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-4 rounded-3xl bg-[var(--surface)] p-6 text-center shadow-sm">
        <p className="mx-auto max-w-md text-sm leading-relaxed text-white/80">{spot.transition}</p>
        <a
          href={CONTACT_URL}
          className="mt-5 inline-block rounded-full bg-[var(--field)] px-5 py-3 text-sm font-medium text-white transition active:scale-95 active:brightness-90"
        >
          Kostenloses Erstgespräch mit AWG vereinbaren
        </a>
      </section>

      {websiteCheck && <WebsiteCheckSection check={websiteCheck} totalScore={analysis.score} />}
    </div>
  )
}

function WebsiteCheckSection({ check, totalScore }: { check: WebsiteCheck; totalScore: number }) {
  const verdict = websiteVerdict(check, totalScore)
  const rows: { label: string; value: string; mark: CheckMark }[] = [
    { label: 'HTTPS', value: check.https ? 'Ja' : 'Nein', mark: check.checks.https },
    { label: 'Erreichbarkeit', value: reachabilityLabel(check), mark: check.checks.speed },
    { label: 'Seitentitel', value: textLabel(check.title, check.titleNote), mark: check.checks.title },
    { label: 'Hauptüberschrift', value: textLabel(check.h1, check.h1Note), mark: check.checks.h1 },
    { label: 'Mobile-Ansicht', value: check.viewport ? 'Viewport-Tag vorhanden' : 'Viewport-Tag fehlt', mark: check.checks.viewport },
    { label: 'Nächster Schritt', value: check.cta ? 'Kontakt-Einstieg erkannt' : 'Kein klarer Einstieg erkannt', mark: check.checks.cta },
  ]

  return (
    <section className="mt-4 rounded-3xl bg-[var(--card)] p-6 shadow-sm">
      <h2 className="text-lg font-light">Technischer Vertrauens-Check (eure Website)</h2>
      <p className="mt-2 text-sm leading-relaxed text-white/75">{WEBSITE_CHECK_INTRO}</p>
      <ul className="mt-4 space-y-2">
        {rows.map((row) => (
          <li key={row.label} className="flex items-start justify-between gap-3 text-sm">
            <span className="text-white/60">{row.label}</span>
            <span className={`max-w-[16rem] text-right ${markClass(row.mark)}`}>{row.value}</span>
          </li>
        ))}
      </ul>
      {verdict && <p className="mt-4 text-sm leading-relaxed text-white/85">{verdict}</p>}
    </section>
  )
}

function reachabilityLabel(check: WebsiteCheck): string {
  if (!check.reachable || check.statusCode == null) return 'Nicht erreichbar'
  const badStatus = check.statusCode < 200 || check.statusCode >= 400
  const speed = badStatus ? 'Fehlerseite' : check.checks.speed === 'gruen' ? 'gut' : check.checks.speed === 'gelb' ? 'mittel' : 'langsam'
  const ms = check.responseTimeMs != null ? `${check.responseTimeMs} ms` : 'ohne Zeit'
  return `${check.statusCode} · ${ms} · ${speed}`
}

function textLabel(value: string | null, note: WebsiteCheck['titleNote']): string {
  if (!value || note === 'fehlt') return 'Fehlt'
  return note === 'lang' ? `${value} · eher lang` : `${value} · klar`
}

function markClass(mark: CheckMark): string {
  if (mark === 'gruen') return 'text-[var(--foreground)]'
  if (mark === 'gelb') return 'text-[var(--awg-muted-strong)]'
  return 'text-red-200'
}
