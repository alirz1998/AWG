import { LEAD_STATUS_LABELS, type LeadStatus } from '@/lib/marketing-leads'

export type LeadCsvRow = {
  company_name: string
  contact_name: string | null
  email: string
  website: string | null
  score: number
  newsletter_opt_in: boolean
  email_confirmed_at: string | null
  created_at: string
  status: LeadStatus
}

const HEADERS = [
  'Firma',
  'Ansprechperson',
  'E-Mail',
  'Website',
  'Score',
  'Newsletter',
  'E-Mail-Status',
  'Erstellt',
  'Status',
]

function neutralize(value: string): string {
  if (/^[\t\r\n ]*[=+\-@]/.test(value)) return `'${value}`
  return value
}

function quote(value: string): string {
  return `"${neutralize(value).replace(/"/g, '""')}"`
}

function formatCreated(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('de-AT', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Vienna',
  }).format(date)
}

export function toLeadsCsv(rows: LeadCsvRow[]): string {
  const lines = [
    HEADERS.map(quote).join(','),
    ...rows.map((row) =>
      [
        row.company_name,
        row.contact_name ?? '',
        row.email,
        row.website ?? '',
        String(row.score),
        row.newsletter_opt_in ? 'Ja' : 'Nein',
        row.email_confirmed_at ? 'Bestätigt' : 'Unbestätigt',
        formatCreated(row.created_at),
        LEAD_STATUS_LABELS[row.status] ?? row.status,
      ]
        .map(quote)
        .join(',')
    ),
  ]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}
