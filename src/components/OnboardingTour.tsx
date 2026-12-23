'use client'

import Link from 'next/link'
import { btnPrimary, btnSecondary } from '@/lib/ui'
import type { TourStep } from '@/lib/onboarding'

export default function OnboardingTour({
  steps,
  index,
  onNext,
  onSkip,
  busy,
}: {
  steps: TourStep[]
  index: number
  onNext: () => void
  onSkip: () => void
  busy: boolean
}) {
  const step = steps[Math.min(index, Math.max(steps.length - 1, 0))]
  if (!step) {
    return (
      <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-5">
        <h1 className="text-2xl font-light text-white">Kurze Tour</h1>
        <p className="mt-3 text-sm text-[var(--muted)]">Für deine Rolle gibt es gerade keine weiteren Bereiche.</p>
        <button type="button" onClick={onSkip} className={`${btnPrimary} mt-6 w-full`}>
          Weiter
        </button>
      </section>
    )
  }

  const last = index >= steps.length - 1

  return (
    <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--muted)]">
          Tour {index + 1} / {steps.length}
        </p>
        <button
          type="button"
          onClick={onSkip}
          disabled={busy}
          className="min-h-11 shrink-0 text-sm text-white underline underline-offset-4"
        >
          Überspringen
        </button>
      </div>
      <h1 className="mt-4 text-2xl font-light text-white">{step.title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{step.body}</p>
      <div className="mt-6 flex flex-col gap-2">
        <Link href={step.href} className={`${btnSecondary} w-full`}>
          {step.openLabel}
        </Link>
        <button type="button" onClick={onNext} disabled={busy} className={`${btnPrimary} w-full`}>
          {last ? 'Tour beenden' : 'Weiter'}
        </button>
      </div>
    </section>
  )
}
