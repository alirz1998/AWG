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
  fromCache: boolean
  refreshLimited: boolean
  quotaLimited: boolean
  demo: boolean
  error: string | null
}

export type CalendarAnsicht = 'monat' | 'liste'

export function contentKalenderHref(options: {
  month?: string | null
  companyId?: string | null
  ansicht?: CalendarAnsicht | null
  refresh?: boolean
  hinweis?: string | null
}): string {
  const params = new URLSearchParams()
  if (options.month) params.set('month', options.month)
  if (options.companyId) params.set('companyId', options.companyId)
  if (options.ansicht === 'liste') params.set('ansicht', 'liste')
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
    fromCache: false,
    refreshLimited: false,
    quotaLimited: false,
    demo: false,
    error: null,
  }
}
