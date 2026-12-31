import type { TourStep } from '@/lib/onboarding'

export function pathMatchesStep(pathname: string, href: string): boolean {
  const path = pathname.split('?')[0] ?? pathname
  const target = href.split('?')[0] ?? href
  if (target === '/dashboard') return path === '/dashboard'
  return path === target || path.startsWith(`${target}/`)
}

export function findTourTarget(target: string, root: ParentNode = document): Element | null {
  const nodes = [...root.querySelectorAll(`[data-tour="${target}"]`)]
  const visible = nodes.find((node) => {
    const box = node.getBoundingClientRect()
    return box.width > 0 && box.height > 0
  })
  return visible ?? nodes[0] ?? null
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
