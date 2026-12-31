const HEX = /^#([0-9a-fA-F]{6})$/

export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim()
  const match = trimmed.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/)
  if (!match) return null
  const raw = match[1]
  const expanded = raw.length === 3 ? `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}` : raw
  const hex = `#${expanded.toUpperCase()}`
  return HEX.test(hex) ? hex : null
}

export function parseCustomerBrandColors(values: unknown): string[] {
  if (!Array.isArray(values)) return []
  const colors: string[] = []
  for (const value of values) {
    if (typeof value !== 'string') continue
    const hex = normalizeHexColor(value)
    if (!hex || colors.includes(hex)) continue
    colors.push(hex)
    if (colors.length === 3) break
  }
  return colors
}

export function normalizeMoodboardLink(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return url.toString()
  } catch {
    return null
  }
}
