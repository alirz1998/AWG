import { isCustomerRole, isInternalStaffRole } from '@/lib/permissions'

export const CHAT_MESSAGE_MAX = 2000
export const CHAT_PREVIEW_MAX = 140
export const CHAT_LIST_LIMIT = 80
export const CHAT_MESSAGE_LIMIT = 200

export type ChatKind = 'customer' | 'internal' | 'note'

export type ChatRoleRow = {
  user_id?: unknown
  role?: unknown
  project_id?: unknown
}

export type ChatConversationSummary = {
  id: string
  kind: ChatKind
  companyId: string | null
  companyName: string | null
  counterpartName: string
  lastMessagePreview: string | null
  lastMessageAt: string | null
  unreadCount: number
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isChatUuid(value: string | null | undefined): boolean {
  return Boolean(value && UUID_RE.test(value))
}

export function isChatKind(value: unknown): value is ChatKind {
  return value === 'customer' || value === 'internal' || value === 'note'
}

export function conversationPairKey(input: {
  kind: ChatKind
  companyId: string | null
  userA: string
  userB: string
}): string {
  if (input.kind === 'note') return `note:${input.userA}`
  const left = input.userA < input.userB ? input.userA : input.userB
  const right = input.userA < input.userB ? input.userB : input.userA
  if (input.kind === 'internal') return `internal:${left}:${right}`
  return `customer:${input.companyId ?? ''}:${left}:${right}`
}

export function findExistingConversationId(
  rows: { id?: unknown; pair_key?: unknown }[] | null | undefined,
  pairKey: string,
): string | null {
  for (const row of rows ?? []) {
    if (row.pair_key === pairKey && typeof row.id === 'string' && row.id) return row.id
  }
  return null
}

export function canSeeConversation(userId: string, participantIds: readonly string[]): boolean {
  return participantIds.includes(userId)
}

export function parseChatBody(value: unknown): { ok: true; body: string } | { ok: false; error: string } {
  if (typeof value !== 'string') return { ok: false, error: 'Die Nachricht fehlt.' }
  const body = value.trim()
  if (!body) return { ok: false, error: 'Bitte schreib eine Nachricht.' }
  if (body.length > CHAT_MESSAGE_MAX) {
    return { ok: false, error: `Die Nachricht darf höchstens ${CHAT_MESSAGE_MAX} Zeichen haben.` }
  }
  return { ok: true, body }
}

export function chatPreview(body: string): string {
  return body.trim().slice(0, CHAT_PREVIEW_MAX)
}

export function displayNameFromMeta(input: {
  vorname?: unknown
  nachname?: unknown
  email?: unknown
  fallback: string
}): string {
  const first = typeof input.vorname === 'string' ? input.vorname.trim() : ''
  const last = typeof input.nachname === 'string' ? input.nachname.trim() : ''
  const name = [first, last].filter(Boolean).join(' ')
  if (name) return name.slice(0, 120)
  if (typeof input.email === 'string' && input.email.includes('@')) {
    return input.email.split('@')[0]?.slice(0, 120) || input.fallback
  }
  return input.fallback
}

export function unreadChatCount(
  messages: { senderId: string; createdAt: string }[],
  lastReadAt: string | null,
  viewerId: string,
  hiddenAt: string | null = null,
): number {
  const readAt = lastReadAt ? Date.parse(lastReadAt) : Number.NEGATIVE_INFINITY
  const hidden = hiddenAt ? Date.parse(hiddenAt) : Number.NEGATIVE_INFINITY
  const floor = Math.max(readAt, hidden)
  let count = 0
  for (const message of messages) {
    if (message.senderId === viewerId) continue
    const created = Date.parse(message.createdAt)
    if (Number.isNaN(created)) continue
    if (created > floor) count += 1
  }
  return count
}

export function conversationVisibleInInbox(input: {
  hiddenAt: string | null
  lastMessageAt: string | null
}): boolean {
  if (!input.hiddenAt) return true
  if (!input.lastMessageAt) return false
  const hidden = Date.parse(input.hiddenAt)
  const last = Date.parse(input.lastMessageAt)
  if (Number.isNaN(hidden) || Number.isNaN(last)) return false
  return last > hidden
}

export function messagesAfterHide<T extends { createdAt: string }>(
  messages: T[],
  hiddenAt: string | null,
): T[] {
  if (!hiddenAt) return messages
  const hidden = Date.parse(hiddenAt)
  if (Number.isNaN(hidden)) return messages
  return messages.filter((message) => {
    const created = Date.parse(message.createdAt)
    return !Number.isNaN(created) && created > hidden
  })
}

export function canHideConversation(input: {
  userId: string
  participantIds: readonly string[]
  kind: ChatKind
}): boolean {
  return input.kind !== 'note' && input.participantIds.includes(input.userId)
}

export function canDeleteOwnNote(input: {
  userId: string
  participantIds: readonly string[]
  kind: ChatKind
}): boolean {
  return input.kind === 'note' && input.participantIds.length === 1 && input.participantIds[0] === input.userId
}

export function sortConversationsUnreadFirst<T extends { unreadCount: number; lastMessageAt: string | null }>(
  rows: T[],
): T[] {
  return [...rows].sort((a, b) => {
    const aUnread = a.unreadCount > 0 ? 1 : 0
    const bUnread = b.unreadCount > 0 ? 1 : 0
    if (aUnread !== bUnread) return bUnread - aUnread
    const aTime = a.lastMessageAt ? Date.parse(a.lastMessageAt) : 0
    const bTime = b.lastMessageAt ? Date.parse(b.lastMessageAt) : 0
    return bTime - aTime
  })
}

export function unreadCustomerConversationsByCompany(
  rows: { kind: ChatKind; companyId: string | null; unreadCount: number }[],
): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const row of rows) {
    if (row.kind !== 'customer' || !row.companyId || row.unreadCount <= 0) continue
    counts[row.companyId] = (counts[row.companyId] ?? 0) + row.unreadCount
  }
  return counts
}

export function internalStaffIds(rows: ChatRoleRow[] | null | undefined): string[] {
  const ids = new Set<string>()
  for (const row of rows ?? []) {
    if (typeof row.user_id !== 'string' || !row.user_id) continue
    if (typeof row.role === 'string' && isInternalStaffRole(row.role)) ids.add(row.user_id)
  }
  return [...ids]
}

export function adminStaffIds(rows: ChatRoleRow[] | null | undefined): string[] {
  const ids = new Set<string>()
  for (const row of rows ?? []) {
    if (typeof row.user_id !== 'string' || !row.user_id) continue
    if (row.role === 'awg_admin') ids.add(row.user_id)
  }
  return [...ids]
}

export function customerUserIdsForCompany(
  rows: ChatRoleRow[] | null | undefined,
  projectIds: readonly string[],
): string[] {
  const allowed = new Set(projectIds)
  const ids = new Set<string>()
  for (const row of rows ?? []) {
    if (typeof row.user_id !== 'string' || !row.user_id) continue
    if (typeof row.project_id !== 'string' || !allowed.has(row.project_id)) continue
    if (typeof row.role === 'string' && isCustomerRole(row.role)) ids.add(row.user_id)
  }
  return [...ids]
}

export function customerCompanyIdsFromRoles(
  rows: { project_id?: unknown; company_id?: unknown; role?: unknown }[] | null | undefined,
): string[] {
  const ids = new Set<string>()
  for (const row of rows ?? []) {
    if (typeof row.company_id !== 'string' || !row.company_id) continue
    if (typeof row.role === 'string' && isCustomerRole(row.role)) ids.add(row.company_id)
  }
  return [...ids]
}

export function customerStaffChoices(input: {
  assigneeIds: readonly string[]
  staffIds: readonly string[]
  adminIds: readonly string[]
}): { ids: string[]; fallbackAdmins: boolean } {
  const staff = new Set(input.staffIds)
  const assignees = [...new Set(input.assigneeIds.filter((id) => staff.has(id)))]
  if (assignees.length > 0) return { ids: assignees, fallbackAdmins: false }
  return { ids: [...new Set(input.adminIds.filter((id) => staff.has(id)))], fallbackAdmins: true }
}

export function customerMayStartChatWith(input: {
  staffUserId: string
  assigneeIds: readonly string[]
  staffIds: readonly string[]
  adminIds: readonly string[]
}): boolean {
  return customerStaffChoices(input).ids.includes(input.staffUserId)
}

export function staffMayStartCustomerChat(input: {
  actorIsInternalStaff: boolean
  targetIsCompanyCustomer: boolean
}): boolean {
  return input.actorIsInternalStaff && input.targetIsCompanyCustomer
}

export function staffMayStartInternalChat(input: {
  actorId: string
  actorIsInternalStaff: boolean
  targetId: string
  targetIsInternalStaff: boolean
}): boolean {
  return (
    input.actorIsInternalStaff &&
    input.targetIsInternalStaff &&
    Boolean(input.actorId) &&
    Boolean(input.targetId) &&
    input.actorId !== input.targetId
  )
}

export function chatNotifyRecipientIds(input: {
  kind: ChatKind
  senderId: string
  participantIds: readonly string[]
}): string[] {
  if (input.kind === 'note') return []
  return [...new Set(input.participantIds.filter((id) => id && id !== input.senderId))]
}

export function chatNotificationCopy(input: {
  senderName: string
  conversationId: string
}): { type: 'chat_message'; title: string; body: string; href: string } {
  const name = input.senderName.trim() || 'Chat'
  return {
    type: 'chat_message',
    title: `Neue Nachricht von ${name}`.slice(0, 160),
    body: 'Öffne den Chat in der AWG-App.',
    href: `/chat/${input.conversationId}`,
  }
}

export function isMissingChatSchema(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false
  const code = (error.code ?? '').toLowerCase()
  if (code === '42p01' || code === 'pgrst205' || code === '42883' || code === 'pgrst202') return true
  const message = (error.message ?? '').toLowerCase()
  return (
    (message.includes('chat_conversations') ||
      message.includes('chat_messages') ||
      message.includes('chat_participants') ||
      message.includes('company_chat_assignees') ||
      message.includes('start_chat_conversation') ||
      message.includes('hide_chat_conversation') ||
      message.includes('delete_own_chat_note') ||
      message.includes('hidden_at')) &&
    (message.includes('does not exist') || message.includes('schema cache') || message.includes('could not find'))
  )
}
