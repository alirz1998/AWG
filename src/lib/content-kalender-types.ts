import type { MetricoolPost } from '@/lib/metricool-model'

export type CalendarCompanyOption = {
  id: string
  name: string
  linked: boolean
}

export type ContentCalendarPayload = {
  isStaff: boolean
  companies: CalendarCompanyOption[]
  selectedCompanyId: string | null
  selectedCompanyName: string | null
  month: string
  schemaReady: boolean
  configured: boolean
  linked: boolean
  needsCompany: boolean
  posts: MetricoolPost[]
  approvals: Record<string, ContentApproval>
  fromCache: boolean
  refreshLimited: boolean
  quotaLimited: boolean
  demo: boolean
  /** Staff-Vorschau: demo, echte Firma, oder null im normalen Admin-/Kundenmodus. */
  preview: 'demo' | 'company' | null
  error: string | null
  /** Kunde ohne Social-Media-Projekt und ohne Metricool-Brand. */
  unavailable: boolean
  /** Kunden-Brand angefragt, während METRICOOL_CLIENT_BRANDS_ENABLED aus ist. */
  clientBrandsDisabled: boolean
}

export type ApprovalStatus = 'pending' | 'approved' | 'changes_requested' | 'rejected'

export type ContentApproval = {
  postKey: string
  status: ApprovalStatus
  comment: string | null
  updatedByName: string | null
  updatedAt: string
}

export type CalendarAnsicht = 'monat' | 'woche' | 'liste'

/** Nur gesetzte, gültige Werte. Fehlt der Parameter, entscheidet die Ansicht über die Viewport-Breite. */
export function parseAnsicht(value: string | null | undefined): CalendarAnsicht | null {
  if (value === 'monat' || value === 'woche' || value === 'liste') return value
  return null
}

export function contentKalenderHref(options: {
  month?: string | null
  week?: string | null
  companyId?: string | null
  ansicht?: CalendarAnsicht | null
  refresh?: boolean
  hinweis?: string | null
}): string {
  const params = new URLSearchParams()
  if (options.month) params.set('month', options.month)
  if (options.week) params.set('week', options.week)
  if (options.companyId) params.set('companyId', options.companyId)
  if (options.ansicht) params.set('ansicht', options.ansicht)
  if (options.refresh) params.set('refresh', '1')
  if (options.hinweis) params.set('hinweis', options.hinweis)
  const query = params.toString()
  return query ? `/content-kalender?${query}` : '/content-kalender'
}

export function emptyCalendarPayload(month: string, isStaff: boolean): ContentCalendarPayload {
  return {
    isStaff,
    companies: [],
    selectedCompanyId: null,
    selectedCompanyName: null,
    month,
    schemaReady: true,
    configured: false,
    linked: false,
    needsCompany: false,
    posts: [],
    approvals: {},
    fromCache: false,
    refreshLimited: false,
    quotaLimited: false,
    demo: false,
    preview: null,
    error: null,
    unavailable: false,
    clientBrandsDisabled: false,
  }
}
