import type { ApprovalStatus, ContentApproval } from '@/lib/content-kalender-types'

const STATUSES: readonly ApprovalStatus[] = ['pending', 'approved', 'changes_requested', 'rejected']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ApprovalWrite = {
  companyId: string
  postKey: string
  /** null behält den bestehenden Status (Notiz ohne Statuswechsel). */
  status: ApprovalStatus | null
  comment: string | null
}

export function isApprovalStatus(value: unknown): value is ApprovalStatus {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value)
}

export function parseApprovalWrite(body: unknown): { ok: true; value: ApprovalWrite } | { ok: false; error: string } {
  if (!isRecord(body)) return { ok: false, error: 'Die Angaben konnten nicht gelesen werden.' }
  const companyId = typeof body.companyId === 'string' ? body.companyId.trim() : ''
  if (!UUID.test(companyId)) return { ok: false, error: 'Die Firma ist ungültig.' }

  const postKey = cleanPostKey(body.postKey)
  if (!postKey) return { ok: false, error: 'Der Beitrag ist ungültig.' }

  let status: ApprovalStatus | null = null
  if (body.status !== undefined && body.status !== null) {
    if (!isApprovalStatus(body.status)) return { ok: false, error: 'Der Status ist ungültig.' }
    status = body.status
  }

  if (!('comment' in body) && status === null) {
    return { ok: false, error: 'Es fehlt ein Status oder eine Notiz.' }
  }

  const comment = cleanComment(body.comment)
  if (comment === 'invalid') return { ok: false, error: 'Die Notiz darf höchstens 1000 Zeichen haben.' }

  return { ok: true, value: { companyId, postKey, status, comment } }
}

export function isMissingApprovalsTable(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false
  const code = error.code ?? ''
  if (code === '42P01' || code === 'PGRST205') return true
  const message = (error.message ?? '').toLowerCase()
  return (
    message.includes('content_approvals') &&
    (message.includes('does not exist') || message.includes('schema cache') || message.includes('could not find'))
  )
}

export function approvalFromRow(row: {
  post_key?: unknown
  status?: unknown
  comment?: unknown
  updated_by_name?: unknown
  updated_at?: unknown
}): ContentApproval | null {
  if (typeof row.post_key !== 'string' || !row.post_key) return null
  if (!isApprovalStatus(row.status)) return null
  const updatedAt = typeof row.updated_at === 'string' ? row.updated_at : ''
  if (!updatedAt) return null
  return {
    postKey: row.post_key,
    status: row.status,
    comment: typeof row.comment === 'string' && row.comment.trim() ? row.comment : null,
    updatedByName: typeof row.updated_by_name === 'string' && row.updated_by_name.trim() ? row.updated_by_name : null,
    updatedAt,
  }
}

export function displayNameFromUser(user: {
  email?: string | null
  user_metadata?: Record<string, unknown> | null
}): string {
  const meta = user.user_metadata ?? {}
  const vorname = typeof meta.vorname === 'string' ? meta.vorname.trim() : ''
  const nachname = typeof meta.nachname === 'string' ? meta.nachname.trim() : ''
  const full = [vorname, nachname].filter(Boolean).join(' ')
  if (full) return full.slice(0, 120)
  if (user.email?.trim()) return user.email.trim().slice(0, 120)
  return 'Unbekannt'
}

function cleanPostKey(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed.length < 1 || trimmed.length > 200) return null
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null
  return trimmed
}

function cleanComment(value: unknown): string | null | 'invalid' {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') return 'invalid'
  const trimmed = value.trim()
  if (trimmed.length > 1000) return 'invalid'
  return trimmed.length > 0 ? trimmed : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
