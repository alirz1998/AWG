import type { TourStep } from '@/lib/onboarding'

export function pathMatchesStep(pathname: string, href: string): boolean {
  const path = pathname.split('?')[0] ?? pathname
  const target = href.split('?')[0] ?? href
  if (target === '/dashboard') return path === '/dashboard'
  return path === target || path.startsWith(`${target}/`)
}

export function findTourTarget(target: string, root: ParentNode = document): Element | null {
  const nodes = [...root.querySelectorAll(`[data-tour="${target}"]`)]
  const visible = nodes.filter((node) => {
    const box = node.getBoundingClientRect()
    return box.width > 0 && box.height > 0
  })
  return visible.at(-1) ?? nodes[0] ?? null
}

export type TourRect = { top: number; left: number; width: number; height: number }

export function placeTourTooltip(input: {
  hole: TourRect
  viewportWidth: number
  viewportHeight: number
  tooltipHeight: number
  safeBottom?: number
  gap?: number
}): { side: 'above' | 'below'; top: number; arrowLeft: number } {
  const gap = input.gap ?? 14
  const safeBottom = input.safeBottom ?? 0
  const spaceBelow = input.viewportHeight - (input.hole.top + input.hole.height) - safeBottom
  const spaceAbove = input.hole.top
  const side: 'above' | 'below' =
    spaceBelow >= input.tooltipHeight + gap || spaceBelow >= spaceAbove ? 'below' : 'above'
  const rawTop =
    side === 'below' ? input.hole.top + input.hole.height + gap : input.hole.top - input.tooltipHeight - gap
  const top = Math.min(Math.max(rawTop, 12), Math.max(12, input.viewportHeight - input.tooltipHeight - 12))
  const center = input.hole.left + input.hole.width / 2
  const arrowLeft = Math.min(Math.max(center - 12, 28), input.viewportWidth - 40)
  return { side, top, arrowLeft }
}

export function nextReachableIndex(
  steps: readonly TourStep[],
  fromIndex: number,
  direction: 1 | -1,
  isPresent: (step: TourStep) => boolean,
): number | 'done' {
  let index = fromIndex + direction
  while (index >= 0 && index < steps.length) {
    if (isPresent(steps[index])) return index
    index += direction
  }
  if (direction === 1) return 'done'
  return Math.max(0, fromIndex)
}

export function clampTourIndex(index: number, length: number): number {
  if (length <= 0) return 0
  return Math.min(Math.max(index, 0), length - 1)
}
