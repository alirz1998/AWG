'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { TourStep } from '@/lib/onboarding'
import { clampTourIndex, findTourTarget, pathMatchesStep, placeTourTooltip, type TourRect } from '@/lib/tour-navigation'
import { btnPrimary, btnSecondary } from '@/lib/ui'

export default function TourCoachmark({
  steps,
  index,
  onLocalAction,
}: {
  steps: TourStep[]
  index: number
  onLocalAction?: (action: 'advance' | 'back' | 'skip') => void
}) {
  const router = useRouter()
  const pathname = usePathname()
  const safeIndex = clampTourIndex(index, steps.length)
  const step = steps[safeIndex]
  const cardRef = useRef<HTMLDivElement>(null)
  const [rect, setRect] = useState<TourRect | null>(null)
  const [tooltipHeight, setTooltipHeight] = useState(220)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const progress = useMemo(() => `${safeIndex + 1}/${steps.length}`, [safeIndex, steps.length])

  useEffect(() => {
    if (!step) return
    if (!pathMatchesStep(pathname, step.href)) {
      router.push(step.href)
    }
  }, [pathname, router, step])

  useEffect(() => {
    if (!step) return
    let cancelled = false
    let tries = 0

    function measure() {
      if (cancelled || !step) return
      const node = findTourTarget(step.target)
      if (!node) {
        tries += 1
        if (tries < 12) {
          window.setTimeout(measure, 150)
          return
        }
        void post('advance')
        return
      }
      const fixed = node.closest('nav, [data-tour="chat"]') !== null || step.target === 'mehr' || step.target === 'chat'
      if (!fixed) node.scrollIntoView({ block: 'center', inline: 'nearest' })
      const box = node.getBoundingClientRect()
      setRect({
        top: box.top,
        left: box.left,
        width: Math.max(box.width, 44),
        height: Math.max(box.height, 44),
      })
    }

    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      cancelled = true
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [pathname, step])

  useLayoutEffect(() => {
    const height = cardRef.current?.getBoundingClientRect().height
    if (height && Math.abs(height - tooltipHeight) > 1) setTooltipHeight(height)
  }, [step, error, tooltipHeight])

  async function post(action: 'advance' | 'back' | 'skip') {
    if (onLocalAction) {
      onLocalAction(action)
      return
    }
    setBusy(true)
    setError(null)
    const response = await fetch('/api/onboarding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    const body = (await response.json().catch(() => null)) as { error?: string; record?: { step?: string } } | null
    setBusy(false)
    if (!response.ok) {
      setError(body?.error ?? 'Die Tour konnte nicht weitergehen.')
      return
    }
    if (body?.record?.step && body.record.step !== 'tour') {
      router.push('/onboarding')
    }
    router.refresh()
  }

  if (!step) return null

  const hole = rect ?? { top: 80, left: 16, width: 120, height: 44 }
  const viewportWidth = typeof window === 'undefined' ? 390 : window.innerWidth
  const viewportHeight = typeof window === 'undefined' ? 844 : window.innerHeight
  const placed = placeTourTooltip({
    hole,
    viewportWidth,
    viewportHeight,
    tooltipHeight,
    safeBottom: 12,
  })

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Tour">
      <div className="absolute inset-0 bg-black/70" />
      <div
        className="pointer-events-none absolute rounded-2xl border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.70)]"
        style={{
          top: hole.top - 6,
          left: hole.left - 6,
          width: hole.width + 12,
          height: hole.height + 12,
        }}
      />
      <div
        ref={cardRef}
        className="absolute left-3 right-3 rounded-2xl border border-[var(--hairline)] bg-[var(--card)] p-4"
        style={{ top: placed.top }}
      >
        <span
          aria-hidden="true"
          data-tour-arrow={placed.side === 'below' ? 'up' : 'down'}
          className="absolute h-0 w-0"
          style={
            placed.side === 'below'
              ? {
                  top: -10,
                  left: placed.arrowLeft - 12,
                  borderLeft: '10px solid transparent',
                  borderRight: '10px solid transparent',
                  borderBottom: '10px solid white',
                }
              : {
                  bottom: -10,
                  left: placed.arrowLeft - 12,
                  borderLeft: '10px solid transparent',
                  borderRight: '10px solid transparent',
                  borderTop: '10px solid white',
                }
          }
        />
        <div className="flex items-start justify-between gap-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--muted)]">Tour {progress}</p>
          <button type="button" onClick={() => post('skip')} disabled={busy} className="min-h-11 text-sm text-white underline">
            Überspringen
          </button>
        </div>
        <h2 className="mt-2 text-xl font-light text-white">{step.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{step.body}</p>
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => post('back')} disabled={busy || safeIndex === 0} className={`${btnSecondary} flex-1`}>
            Zurück
          </button>
          <button type="button" onClick={() => post('advance')} disabled={busy} className={`${btnPrimary} flex-1`}>
            Weiter
          </button>
        </div>
      </div>
    </div>
  )
}
