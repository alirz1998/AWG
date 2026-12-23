export const KUNDENNUMMER_TIME_ZONE = 'Europe/Vienna'

export function viennaDateParts(at: Date = new Date()): { day: string; month: string; year: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: KUNDENNUMMER_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(at)

  const day = parts.find((part) => part.type === 'day')?.value ?? ''
  const month = parts.find((part) => part.type === 'month')?.value ?? ''
  const year = parts.find((part) => part.type === 'year')?.value ?? ''
  return { day, month, year }
}

export function formatKundennummerFromDate(at: Date = new Date()): string {
  const { day, month, year } = viennaDateParts(at)
  return `${day}${month}${year}`
}

export function isEightDigitKundennummer(value: string | null | undefined): boolean {
  return typeof value === 'string' && /^\d{8}$/.test(value)
}

export function duplicateKundennummerHint(
  kundennummer: string | null | undefined,
  companies: readonly { id: string; kundennummer: string | null }[],
  companyId: string,
): string | null {
  const value = kundennummer?.trim() ?? ''
  if (!value) return null
  const others = companies.filter(
    (company) => company.id !== companyId && (company.kundennummer ?? '').trim() === value,
  )
  if (others.length === 0) return null
  return others.length === 1
    ? 'Diese Kundennummer ist bereits bei einer anderen Firma vergeben.'
    : `Diese Kundennummer ist bereits bei ${others.length} anderen Firmen vergeben.`
}
