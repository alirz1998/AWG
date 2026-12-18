export const VIEW_AS_COOKIE = 'awg_view_as'

const COMPANY_PREFIX = 'company:'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ViewAsTarget = { mode: 'demo' } | { mode: 'company'; companyId: string }

export type PortalProject = {
  id: string
  service_type: string
  status: string
  companyName: string
  kundennummer: string | null
}

export type ViewAsState = {
  mode: 'demo' | 'company'
  readOnly: true
  companyId: string
  companyName: string
  branche: string | null
  kundennummer: string | null
  bannerLabel: string
  projects: PortalProject[]
}

export function parseViewAsCookie(value: string | undefined | null): ViewAsTarget | null {
  if (!value) return null
  const raw = value.trim()
  if (raw === 'demo') return { mode: 'demo' }
  if (!raw.startsWith(COMPANY_PREFIX)) return null
  const companyId = raw.slice(COMPANY_PREFIX.length).toLowerCase()
  if (!UUID_RE.test(companyId)) return null
  return { mode: 'company', companyId }
}

export function serializeViewAsCookie(target: ViewAsTarget): string {
  if (target.mode === 'demo') return 'demo'
  return `${COMPANY_PREFIX}${target.companyId.toLowerCase()}`
}

export function viewAsCookieOptions(secure: boolean, maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure,
    maxAge,
  }
}
