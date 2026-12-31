import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { TourStep } from '@/lib/onboarding'
import { clampTourIndex, nextReachableIndex, pathMatchesStep, placeTourTooltip } from '@/lib/tour-navigation'

const steps: TourStep[] = [
  { id: 'uebersicht', title: 'Übersicht', body: 'A', href: '/dashboard', openLabel: 'Öffnen', target: 'uebersicht' },
  { id: 'kalender', title: 'Kalender', body: 'B', href: '/content-kalender', openLabel: 'Öffnen', target: 'kalender' },
  { id: 'dokumente', title: 'Dokumente', body: 'C', href: '/projekt/dokumente', openLabel: 'Öffnen', target: 'dokumente' },
]

describe('tour navigation', () => {
  it('matches the page of a step without getting stuck on query strings', () => {
    assert.equal(pathMatchesStep('/dashboard', '/dashboard?project=1'), true)
    assert.equal(pathMatchesStep('/projekt/dokumente', '/projekt/dokumente?project=1'), true)
    assert.equal(pathMatchesStep('/profil', '/dashboard'), false)
  })

  it('skips missing targets instead of staying on the same step', () => {
    const next = nextReachableIndex(steps, 0, 1, (step) => step.id !== 'kalender')
    assert.equal(next, 2)
  })

  it('finishes when no later target exists', () => {
    const next = nextReachableIndex(steps, 2, 1, () => true)
    assert.equal(next, 'done')
  })

  it('goes back to the previous available step', () => {
    const prev = nextReachableIndex(steps, 2, -1, (step) => step.id !== 'kalender')
    assert.equal(prev, 0)
  })

  it('keeps the index inside the step list', () => {
    assert.equal(clampTourIndex(9, 3), 2)
    assert.equal(clampTourIndex(-1, 3), 0)
  })

  it('places the card above a bottom target and points the arrow down', () => {
    const placed = placeTourTooltip({
      hole: { top: 760, left: 300, width: 56, height: 56 },
      viewportWidth: 390,
      viewportHeight: 844,
      tooltipHeight: 210,
      safeBottom: 34,
    })
    assert.equal(placed.side, 'above')
    assert.ok(placed.top < 760)
    assert.ok(placed.arrowLeft > 280)
  })

  it('places the card below a top target', () => {
    const placed = placeTourTooltip({
      hole: { top: 40, left: 16, width: 140, height: 36 },
      viewportWidth: 390,
      viewportHeight: 844,
      tooltipHeight: 210,
    })
    assert.equal(placed.side, 'below')
    assert.ok(placed.top > 70)
  })
})
