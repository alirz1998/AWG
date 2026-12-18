import { AnimatedNumber } from '@/components/DashboardCard'
import type { MarketingAnalysis, PillarResult } from '@/lib/marketing-analysis'

const CONTACT_URL = 'https://awgit.at/kontact'

export function ScoreHero({
  score,
  categoryLabel,
  categorySummary,
}: {
  score: number
  categoryLabel: string
  categorySummary?: string
}) {
  return (
    <div className="rounded-3xl bg-[var(--card)] p-6 text-center shadow-sm">
      <p className="text-xs uppercase tracking-[0.16em] text-white/60">AWG Marketing-Score</p>
      <p className="mt-2 text-6xl font-light tabular-nums">
        <AnimatedNumber value={score} />
      </p>
      <p className="text-sm text-white/50">von 100</p>
      <p className="mx-auto mt-4 inline-block rounded-full bg-[var(--field)] px-4 py-1.5 text-sm">{categoryLabel}</p>
      {categorySummary && <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/75">{categorySummary}</p>}
    </div>
  )
}

export function PillarBars({ pillars }: { pillars: Pick<PillarResult, 'label' | 'score'>[] }) {
  return (
    <ul className="space-y-3">
      {pillars.map((pillar) => (
        <li key={pillar.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span>{pillar.label}</span>
            <span className="tabular-nums text-white/70">{pillar.score}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-white" style={{ width: `${pillar.score}%` }} />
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
}: {
  companyName: string
  analysis: MarketingAnalysis
  notice?: 'mail' | 'mailfehler' | null
}) {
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

      <ScoreHero score={analysis.score} categoryLabel={analysis.categoryLabel} categorySummary={analysis.categorySummary} />

      <section className="mt-4 rounded-3xl bg-[var(--card)] p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-light">Die sechs Bereiche</h2>
        <PillarBars pillars={analysis.pillars} />
      </section>

      <section className="mt-4 rounded-3xl bg-[var(--card)] p-6 shadow-sm">
        <h2 className="mb-1 text-lg font-light">Was schon trägt</h2>
        {analysis.strengths.length === 0 ? (
          <p className="text-sm leading-relaxed text-white/75">
            Noch kein Bereich liegt klar vorn. Der höchste Wert ist {strongest(analysis).label} ({strongest(analysis).score}). Dort weiterzumachen ist leichter, als überall gleichzeitig anzufangen.
          </p>
        ) : (
          <ul className="space-y-3">
            {analysis.strengths.map((item) => (
              <li key={item.title}>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-sm leading-relaxed text-white/75">{item.text}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4 rounded-3xl bg-[var(--card)] p-6 shadow-sm">
        <h2 className="mb-1 text-lg font-light">Größte Hebel</h2>
        <p className="mb-3 text-sm text-white/60">Ihr nennt als Engpass: {analysis.statedBottleneck}</p>
        <ul className="space-y-3">
          {analysis.bottlenecks.map((item) => (
            <li key={item.title}>
              <p className="text-sm font-medium">{item.title}</p>
              <p className="text-sm leading-relaxed text-white/75">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 rounded-3xl bg-[var(--card)] p-6 shadow-sm">
        <h2 className="mb-1 text-lg font-light">Drei Schritte für die nächsten 30 Tage</h2>
        <p className="mb-4 text-sm text-white/60">Konkret, nacheinander, ohne neues Tool als Voraussetzung.</p>
        <ol className="space-y-4">
          {analysis.quickWins.map((win, index) => (
            <li key={win.title} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--field)] text-sm">{index + 1}</span>
              <div>
                <p className="text-sm font-medium">{win.title}</p>
                <p className="text-sm leading-relaxed text-white/75">{win.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-4 rounded-3xl bg-[var(--surface)] p-6 text-center shadow-sm">
        <h2 className="text-lg font-light">Das Ergebnis mit AWG durchgehen</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-white/75">
          Im kostenlosen Erstgespräch ordnen wir den Score ein und sagen euch, welcher der drei Schritte sich für euren Betrieb zuerst lohnt.
        </p>
        <a
          href={CONTACT_URL}
          className="mt-5 inline-block rounded-full bg-[var(--field)] px-5 py-3 text-sm font-medium text-white transition active:scale-95 active:brightness-90"
        >
          Kostenloses Erstgespräch mit AWG vereinbaren
        </a>
      </section>
    </div>
  )
}

function strongest(analysis: MarketingAnalysis): PillarResult {
  return analysis.pillars.reduce((best, pillar) => (pillar.score > best.score ? pillar : best))
}
