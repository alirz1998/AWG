// Reine Einordnung des Website-Checks. Der Abruf selbst liegt in website-check-server.ts.

export type CheckMark = 'gruen' | 'gelb' | 'rot'

export type WebsiteCheck = {
  url: string
  https: boolean
  reachable: boolean
  statusCode: number | null
  responseTimeMs: number | null
  speed: 'gut' | 'mittel' | 'langsam' | 'unerreichbar'
  title: string | null
  titleNote: 'klar' | 'lang' | 'fehlt'
  h1: string | null
  h1Note: 'klar' | 'lang' | 'fehlt'
  viewport: boolean
  cta: boolean
  checks: {
    https: CheckMark
    speed: CheckMark
    title: CheckMark
    h1: CheckMark
    viewport: CheckMark
    cta: CheckMark
  }
  checkedAt: string
}

const TECH_CLEAN =
  'Technisch steht eure Website sauber da – der Engpass liegt nicht in der Technik, sondern in Sichtbarkeit, Positionierung oder Beweisen (siehe euer größter blinder Fleck oben).'

const TECH_LEVER = 'Das ist ein schneller Hebel, der euch sofort Anfragen rettet, ohne einen Cent mehr Werbebudget.'

export const WEBSITE_CHECK_INTRO =
  'Viele Interessenten entdecken euch über Empfehlungen oder Social Media – und prüfen dann in 10 Sekunden eure Website. Wenn Technik, Mobile-Ansicht oder der nächste Schritt dort haken, verliert ihr Interessenten, die eigentlich schon warm waren.'

export function websiteVerdict(check: WebsiteCheck, totalScore: number): string | null {
  const marks = Object.values(check.checks)
  const allGreen = marks.every((mark) => mark === 'gruen')
  if (allGreen && totalScore < 18) return TECH_CLEAN
  if (!allGreen) return TECH_LEVER
  return null
}

export function parseWebsiteCheck(value: unknown): WebsiteCheck | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const checks = record.checks
  if (!checks || typeof checks !== 'object') return null
  const marks = checks as Record<string, unknown>
  if (!isMark(marks.https) || !isMark(marks.speed) || !isMark(marks.title) || !isMark(marks.h1) || !isMark(marks.viewport) || !isMark(marks.cta)) {
    return null
  }
  if (typeof record.url !== 'string' || typeof record.https !== 'boolean' || typeof record.reachable !== 'boolean') return null
  if (typeof record.viewport !== 'boolean' || typeof record.cta !== 'boolean') return null
  if (!isSpeed(record.speed) || !isNote(record.titleNote) || !isNote(record.h1Note)) return null
  if (typeof record.checkedAt !== 'string') return null
  return {
    url: record.url.slice(0, 300),
    https: record.https,
    reachable: record.reachable,
    statusCode: typeof record.statusCode === 'number' ? record.statusCode : null,
    responseTimeMs: typeof record.responseTimeMs === 'number' ? record.responseTimeMs : null,
    speed: record.speed,
    title: typeof record.title === 'string' ? record.title.slice(0, 180) : null,
    titleNote: record.titleNote,
    h1: typeof record.h1 === 'string' ? record.h1.slice(0, 180) : null,
    h1Note: record.h1Note,
    viewport: record.viewport,
    cta: record.cta,
    checks: {
      https: marks.https,
      speed: marks.speed,
      title: marks.title,
      h1: marks.h1,
      viewport: marks.viewport,
      cta: marks.cta,
    },
    checkedAt: record.checkedAt,
  }
}

export function buildWebsiteCheck(input: {
  url: string
  reachable: boolean
  https: boolean
  statusCode: number | null
  responseTimeMs: number | null
  html: string | null
  checkedAt: string
}): WebsiteCheck {
  const parsed = input.html ? parseHtml(input.html) : { title: null, h1: null, viewport: false, cta: false }
  const titleNote = textNote(parsed.title, 70)
  const h1Note = textNote(parsed.h1, 90)
  const statusOk = input.reachable && input.statusCode != null && input.statusCode >= 200 && input.statusCode < 400
  const speed = !input.reachable || input.responseTimeMs == null ? 'unerreichbar' : speedBand(input.responseTimeMs)

  const checks = {
    https: input.reachable && input.https ? 'gruen' : 'rot',
    speed: !statusOk ? 'rot' : speed === 'gut' ? 'gruen' : speed === 'mittel' ? 'gelb' : 'rot',
    title: !input.reachable ? 'rot' : titleNote === 'klar' ? 'gruen' : titleNote === 'lang' ? 'gelb' : 'rot',
    h1: !input.reachable ? 'rot' : h1Note === 'klar' ? 'gruen' : h1Note === 'lang' ? 'gelb' : 'rot',
    viewport: input.reachable && parsed.viewport ? 'gruen' : 'rot',
    cta: input.reachable && parsed.cta ? 'gruen' : 'rot',
  } as const

  return {
    url: input.url,
    https: input.reachable && input.https,
    reachable: input.reachable,
    statusCode: input.statusCode,
    responseTimeMs: input.responseTimeMs,
    speed: statusOk ? speed : input.reachable ? speed : 'unerreichbar',
    title: parsed.title,
    titleNote: input.reachable ? titleNote : 'fehlt',
    h1: parsed.h1,
    h1Note: input.reachable ? h1Note : 'fehlt',
    viewport: input.reachable && parsed.viewport,
    cta: input.reachable && parsed.cta,
    checks,
    checkedAt: input.checkedAt,
  }
}

export function parseHtml(html: string): { title: string | null; h1: string | null; viewport: boolean; cta: boolean } {
  const withoutNoise = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
  const titleMatch = withoutNoise.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const h1Match = withoutNoise.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
  const viewport = /<meta\b[^>]*\bname\s*=\s*(?:"viewport"|'viewport'|viewport(?=[\s/>]))/i.test(withoutNoise)
  const cta = /tel:|mailto:|kontakt|anfrage|termin|buchen|erstgespr[aä]ch|erstgespraech|r[uü]ckruf|anrufen/i.test(withoutNoise)
  return {
    title: cleanText(titleMatch?.[1] ?? ''),
    h1: cleanText(h1Match?.[1] ?? ''),
    viewport,
    cta,
  }
}

function cleanText(value: string): string | null {
  const text = decodeEntities(value.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
  if (!text) return null
  return text.slice(0, 180)
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, digits: string) => safeChar(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => safeChar(parseInt(hex, 16)))
}

function safeChar(code: number): string {
  if (!Number.isFinite(code) || code < 32 || code > 0x10ffff) return ''
  return String.fromCodePoint(code)
}

function textNote(value: string | null, shortLimit: number): 'klar' | 'lang' | 'fehlt' {
  if (!value) return 'fehlt'
  return value.length <= shortLimit ? 'klar' : 'lang'
}

function speedBand(ms: number): 'gut' | 'mittel' | 'langsam' {
  if (ms < 1500) return 'gut'
  if (ms <= 3000) return 'mittel'
  return 'langsam'
}

function isMark(value: unknown): value is CheckMark {
  return value === 'gruen' || value === 'gelb' || value === 'rot'
}

function isSpeed(value: unknown): value is WebsiteCheck['speed'] {
  return value === 'gut' || value === 'mittel' || value === 'langsam' || value === 'unerreichbar'
}

function isNote(value: unknown): value is WebsiteCheck['titleNote'] {
  return value === 'klar' || value === 'lang' || value === 'fehlt'
}
