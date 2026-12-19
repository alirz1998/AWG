export function halloGreeting(vorname: string | null | undefined): string {
  const name = vorname?.trim()
  return name ? `Hallo, ${name}` : 'Hallo'
}
