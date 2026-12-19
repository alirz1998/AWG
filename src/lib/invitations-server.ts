import { createServiceClient } from '@/lib/supabase/service'
import { ROLE_LABELS, SERVICE_LABELS } from '@/lib/labels'

export type InvitationPreview = {
  email: string
  kind: 'customer' | 'team'
  companyName: string | null
  projectLabel: string | null
  roleLabel: string | null
  expired: boolean
  accepted: boolean
}

type InvitationRow = {
  email: string
  role: string
  status: string
  expires_at: string
  company_id: string | null
  project_id: string | null
  projects:
    | { service_type: string; companies: { name: string } | { name: string }[] | null }
    | { service_type: string; companies: { name: string } | { name: string }[] | null }[]
    | null
}

function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

export async function loadInvitationPreview(token: string): Promise<InvitationPreview | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null
  }

  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('invitations')
    .select('email, role, status, expires_at, company_id, project_id, projects(service_type, companies(name))')
    .eq('token', token)
    .maybeSingle()

  if (error || !data) return null

  const row = data as InvitationRow
  const project = unwrapOne(row.projects)
  const company = unwrapOne(project?.companies ?? null)
  const staffRole = row.role === 'awg_admin' || row.role === 'awg_team' || row.role === 'buchhaltung'
  const expired = row.status === 'offen' && new Date(row.expires_at) < new Date()

  return {
    email: row.email,
    kind: staffRole || !row.project_id ? 'team' : 'customer',
    companyName: company?.name ?? null,
    projectLabel: project ? (SERVICE_LABELS[project.service_type] ?? project.service_type) : null,
    roleLabel: ROLE_LABELS[row.role] ?? row.role,
    expired: expired || row.status === 'abgelaufen',
    accepted: row.status === 'angenommen',
  }
}
