export const LEAD_STATUSES = ['neu', 'kontaktiert', 'kunde', 'archiviert'] as const

export type LeadStatus = (typeof LEAD_STATUSES)[number]

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  neu: 'Neu',
  kontaktiert: 'Kontaktiert',
  kunde: 'Kunde',
  archiviert: 'Archiviert',
}

export type MarketingLead = {
  id: string
  company_name: string
  contact_name: string | null
  email: string
  website: string | null
  website_check: unknown
  newsletter_opt_in: boolean
  answers: unknown
  score: number
  category_label: string
  status: LeadStatus
  email_confirmed_at: string | null
  newsletter_confirmed_at: string | null
  converted_company_id: string | null
  created_at: string
}

export function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value)
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}
