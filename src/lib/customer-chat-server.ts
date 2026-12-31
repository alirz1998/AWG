import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { getAuthUser, getUserProjectRoles, unwrapOne } from '@/lib/auth-session'
import { getActiveViewAs } from '@/lib/view-as-server'
import { primaryStaffRole } from '@/lib/permissions'
import {
  CHAT_LIST_LIMIT,
  CHAT_MESSAGE_LIMIT,
  adminStaffIds,
  chatNotificationCopy,
  chatNotifyRecipientIds,
  customerStaffChoices,
  customerUserIdsForCompany,
  displayNameFromMeta,
  internalStaffIds,
  isChatKind,
  isChatUuid,
  isMissingChatSchema,
  parseChatBody,
  sortConversationsUnreadFirst,
  staffMayStartCustomerChat,
  staffMayStartInternalChat,
  unreadChatCount,
  unreadCustomerConversationsByCompany,
  canDeleteOwnNote,
  canHideConversation,
  conversationVisibleInInbox,
  messagesAfterHide,
  type ChatConversationSummary,
  type ChatKind,
} from '@/lib/customer-chat'
import { notifyUsers } from '@/lib/notifications-server'

type ServiceClient = ReturnType<typeof createServiceClient>
type ServerClient = Awaited<ReturnType<typeof createClient>>

export type ChatActor = {
  userId: string
  isInternalStaff: boolean
  isAdmin: boolean
  staffRole: ReturnType<typeof primaryStaffRole>
  viewAsActive: boolean
  displayName: string
}

export type ChatPerson = {
  userId: string
  name: string
}

export type ChatMessageView = {
  id: string
  senderId: string
  senderName: string
  body: string
  createdAt: string
  mine: boolean
}

function serviceClientOrNull(): ServiceClient | null {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null
  try {
    return createServiceClient()
  } catch {
    return null
  }
}

export async function getChatActor(): Promise<ChatActor | null> {
  const user = await getAuthUser()
  if (!user) return null
  const [roles, viewAs] = await Promise.all([getUserProjectRoles(), getActiveViewAs()])
  const staffRole = primaryStaffRole(roles)
  const meta = user.user_metadata ?? {}
  return {
    userId: user.id,
    isInternalStaff: staffRole === 'awg_admin' || staffRole === 'awg_team',
    isAdmin: staffRole === 'awg_admin',
    staffRole,
    viewAsActive: Boolean(viewAs),
    displayName: displayNameFromMeta({
      vorname: meta.vorname,
      nachname: meta.nachname,
      email: user.email,
      fallback: staffRole === 'awg_admin' || staffRole === 'awg_team' ? 'AWG' : 'Kunde',
    }),
  }
}

export async function requireChatActor(): Promise<
  { ok: true; actor: ChatActor } | { ok: false; status: 401 | 403; error: string }
> {
  const actor = await getChatActor()
  if (!actor) return { ok: false, status: 401, error: 'Nicht angemeldet.' }
  if (actor.staffRole === 'buchhaltung') {
    return { ok: false, status: 403, error: 'Kein Zugriff.' }
  }
  return { ok: true, actor }
}

async function namesByUserId(userIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  const writer = serviceClientOrNull()
  if (!writer) return map
  for (const userId of [...new Set(userIds)]) {
    const { data, error } = await writer.auth.admin.getUserById(userId)
    if (error || !data.user) continue
    const meta = data.user.user_metadata ?? {}
    map.set(
      userId,
      displayNameFromMeta({
        vorname: meta.vorname,
        nachname: meta.nachname,
        email: data.user.email,
        fallback: 'Person',
      }),
    )
  }
  return map
}

async function loadRoleRows(client: ServerClient | ServiceClient) {
  const { data, error } = await client.from('user_project_roles').select('user_id, role, project_id')
  if (error) return []
  return data ?? []
}

export async function listChatInbox(actor: ChatActor): Promise<{
  schemaReady: boolean
  conversations: ChatConversationSummary[]
  unreadTotal: number
  unreadByCompany: Record<string, number>
}> {
  if (actor.viewAsActive) {
    return { schemaReady: true, conversations: [], unreadTotal: 0, unreadByCompany: {} }
  }

  const supabase = await createClient()
  const mineWithHide = await supabase
    .from('chat_participants')
    .select('conversation_id, last_read_at, display_name, hidden_at')
    .eq('user_id', actor.userId)
  const mine =
    mineWithHide.error && (mineWithHide.error.message ?? '').toLowerCase().includes('hidden_at')
      ? await supabase
          .from('chat_participants')
          .select('conversation_id, last_read_at, display_name')
          .eq('user_id', actor.userId)
      : mineWithHide

  if (mine.error) {
    if (isMissingChatSchema(mine.error)) {
      return { schemaReady: false, conversations: [], unreadTotal: 0, unreadByCompany: {} }
    }
    return { schemaReady: true, conversations: [], unreadTotal: 0, unreadByCompany: {} }
  }

  const conversationIds = (mine.data ?? [])
    .map((row) => (typeof row.conversation_id === 'string' ? row.conversation_id : ''))
    .filter(Boolean)
  if (conversationIds.length === 0) {
    return { schemaReady: true, conversations: [], unreadTotal: 0, unreadByCompany: {} }
  }

  const [{ data: conversations }, { data: participants }, { data: messages }] = await Promise.all([
    supabase
      .from('chat_conversations')
      .select('id, kind, company_id, last_message_at, last_message_preview, companies(name)')
      .in('id', conversationIds)
      .order('last_message_at', { ascending: false, nullsFirst: false })
      .limit(CHAT_LIST_LIMIT),
    supabase.from('chat_participants').select('conversation_id, user_id, display_name').in('conversation_id', conversationIds),
    supabase
      .from('chat_messages')
      .select('conversation_id, sender_id, created_at')
      .in('conversation_id', conversationIds)
      .order('created_at', { ascending: true }),
  ])

  const readAt = new Map<string, string | null>()
  const hiddenAt = new Map<string, string | null>()
  for (const row of mine.data ?? []) {
    if (typeof row.conversation_id === 'string') {
      readAt.set(row.conversation_id, typeof row.last_read_at === 'string' ? row.last_read_at : null)
      hiddenAt.set(
        row.conversation_id,
        'hidden_at' in row && typeof row.hidden_at === 'string' ? row.hidden_at : null,
      )
    }
  }

  const people = new Map<string, { userId: string; displayName: string }[]>()
  for (const row of participants ?? []) {
    if (typeof row.conversation_id !== 'string' || typeof row.user_id !== 'string') continue
    const list = people.get(row.conversation_id) ?? []
    list.push({
      userId: row.user_id,
      displayName: typeof row.display_name === 'string' && row.display_name.trim() ? row.display_name : 'Person',
    })
    people.set(row.conversation_id, list)
  }

  const byConversation = new Map<string, { senderId: string; createdAt: string }[]>()
  for (const row of messages ?? []) {
    if (typeof row.conversation_id !== 'string' || typeof row.sender_id !== 'string' || typeof row.created_at !== 'string') {
      continue
    }
    const list = byConversation.get(row.conversation_id) ?? []
    list.push({ senderId: row.sender_id, createdAt: row.created_at })
    byConversation.set(row.conversation_id, list)
  }

  const summaries: ChatConversationSummary[] = []
  for (const row of conversations ?? []) {
    if (typeof row.id !== 'string' || !isChatKind(row.kind)) continue
    const members = people.get(row.id) ?? []
    const counterpart = members.find((member) => member.userId !== actor.userId)
    const company = unwrapOne(row.companies as { name?: string } | { name?: string }[] | null)
    const hidden = hiddenAt.get(row.id) ?? null
    const lastMessageAt = typeof row.last_message_at === 'string' ? row.last_message_at : null
    if (!conversationVisibleInInbox({ hiddenAt: hidden, lastMessageAt })) continue
    const visibleMessages = messagesAfterHide(byConversation.get(row.id) ?? [], hidden)
    const unreadCount = unreadChatCount(visibleMessages, readAt.get(row.id) ?? null, actor.userId, hidden)
    summaries.push({
      id: row.id,
      kind: row.kind,
      companyId: typeof row.company_id === 'string' ? row.company_id : null,
      companyName: typeof company?.name === 'string' ? company.name : null,
      counterpartName:
        row.kind === 'note' ? 'Nur für mich' : counterpart?.displayName || (row.kind === 'internal' ? 'AWG' : 'Chat'),
      lastMessagePreview: typeof row.last_message_preview === 'string' ? row.last_message_preview : null,
      lastMessageAt,
      unreadCount,
    })
  }

  const sorted = sortConversationsUnreadFirst(summaries)
  return {
    schemaReady: true,
    conversations: sorted,
    unreadTotal: sorted.reduce((sum, row) => sum + row.unreadCount, 0),
    unreadByCompany: unreadCustomerConversationsByCompany(sorted),
  }
}

export async function loadChatThread(
  actor: ChatActor,
  conversationId: string,
): Promise<
  | {
      ok: true
      conversation: ChatConversationSummary
      messages: ChatMessageView[]
      canWrite: boolean
    }
  | { ok: false; status: number; error: string }
> {
  if (!isChatUuid(conversationId)) return { ok: false, status: 400, error: 'Die Unterhaltung fehlt.' }
  if (actor.viewAsActive) {
    return { ok: false, status: 403, error: 'In der Kunden-Ansicht sind private Chats nicht sichtbar.' }
  }

  const supabase = await createClient()
  const conversation = await supabase
    .from('chat_conversations')
    .select('id, kind, company_id, last_message_at, last_message_preview, companies(name)')
    .eq('id', conversationId)
    .maybeSingle()

  if (conversation.error) {
    if (isMissingChatSchema(conversation.error)) {
      return { ok: false, status: 503, error: 'Der Chat ist noch nicht eingerichtet.' }
    }
    return { ok: false, status: 500, error: 'Die Unterhaltung konnte nicht geladen werden.' }
  }
  if (!conversation.data || !isChatKind(conversation.data.kind)) {
    return { ok: false, status: 404, error: 'Unterhaltung nicht gefunden.' }
  }

  const [participantsResult, { data: messageRows }, mineInitial] = await Promise.all([
    supabase.from('chat_participants').select('user_id, display_name, last_read_at, hidden_at').eq('conversation_id', conversationId),
    supabase
      .from('chat_messages')
      .select('id, sender_id, sender_name, body, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(CHAT_MESSAGE_LIMIT),
    supabase
      .from('chat_participants')
      .select('last_read_at, hidden_at')
      .eq('conversation_id', conversationId)
      .eq('user_id', actor.userId)
      .maybeSingle(),
  ])
  const mine =
    mineInitial.error && (mineInitial.error.message ?? '').toLowerCase().includes('hidden_at')
      ? await supabase
          .from('chat_participants')
          .select('last_read_at')
          .eq('conversation_id', conversationId)
          .eq('user_id', actor.userId)
          .maybeSingle()
      : mineInitial
  const participants =
    participantsResult.error && (participantsResult.error.message ?? '').toLowerCase().includes('hidden_at')
      ? (
          await supabase
            .from('chat_participants')
            .select('user_id, display_name, last_read_at')
            .eq('conversation_id', conversationId)
        ).data
      : participantsResult.data

  const memberIds = (participants ?? [])
    .map((row) => (typeof row.user_id === 'string' ? row.user_id : ''))
    .filter(Boolean)
  if (!memberIds.includes(actor.userId)) {
    return { ok: false, status: 404, error: 'Unterhaltung nicht gefunden.' }
  }

  const counterpart = (participants ?? []).find((row) => row.user_id !== actor.userId)
  const company = unwrapOne(conversation.data.companies as { name?: string } | { name?: string }[] | null)
  const hidden =
    mine.data && 'hidden_at' in mine.data && typeof mine.data.hidden_at === 'string' ? mine.data.hidden_at : null
  const messages: ChatMessageView[] = []
  for (const row of messagesAfterHide(
    (messageRows ?? []).map((item) => ({
      ...item,
      createdAt: typeof item.created_at === 'string' ? item.created_at : '',
    })),
    hidden,
  )) {
    if (typeof row.id !== 'string' || typeof row.sender_id !== 'string' || typeof row.body !== 'string') continue
    messages.push({
      id: row.id,
      senderId: row.sender_id,
      senderName: typeof row.sender_name === 'string' ? row.sender_name : 'Person',
      body: row.body,
      createdAt: typeof row.created_at === 'string' ? row.created_at : '',
      mine: row.sender_id === actor.userId,
    })
  }

  return {
    ok: true,
    conversation: {
      id: conversation.data.id,
      kind: conversation.data.kind,
      companyId: typeof conversation.data.company_id === 'string' ? conversation.data.company_id : null,
      companyName: typeof company?.name === 'string' ? company.name : null,
      counterpartName:
        conversation.data.kind === 'note'
          ? 'Nur für mich'
          : typeof counterpart?.display_name === 'string'
            ? counterpart.display_name
            : 'Chat',
      lastMessagePreview:
        typeof conversation.data.last_message_preview === 'string' ? conversation.data.last_message_preview : null,
      lastMessageAt: typeof conversation.data.last_message_at === 'string' ? conversation.data.last_message_at : null,
      unreadCount: unreadChatCount(
        messages.map((message) => ({ senderId: message.senderId, createdAt: message.createdAt })),
        typeof mine.data?.last_read_at === 'string' ? mine.data.last_read_at : null,
        actor.userId,
        hidden,
      ),
    },
    messages,
    canWrite: true,
  }
}

export async function markChatRead(
  actor: ChatActor,
  conversationId: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!isChatUuid(conversationId)) return { ok: false, status: 400, error: 'Die Unterhaltung fehlt.' }
  if (actor.viewAsActive) return { ok: false, status: 403, error: 'In der Kunden-Ansicht wird nichts gespeichert.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('chat_participants')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .eq('user_id', actor.userId)
  if (error) {
    if (isMissingChatSchema(error)) return { ok: false, status: 503, error: 'Der Chat ist noch nicht eingerichtet.' }
    return { ok: false, status: 500, error: 'Der Lesestatus konnte nicht gespeichert werden.' }
  }
  return { ok: true }
}

export async function sendChatMessage(
  actor: ChatActor,
  conversationId: string,
  rawBody: unknown,
): Promise<{ ok: true; message: ChatMessageView } | { ok: false; status: number; error: string }> {
  if (!isChatUuid(conversationId)) return { ok: false, status: 400, error: 'Die Unterhaltung fehlt.' }
  if (actor.viewAsActive) return { ok: false, status: 403, error: 'In der Kunden-Ansicht wird nichts gesendet.' }
  const parsed = parseChatBody(rawBody)
  if (!parsed.ok) return { ok: false, status: 400, error: parsed.error }

  const thread = await loadChatThread(actor, conversationId)
  if (!thread.ok) return thread

  const supabase = await createClient()
  const inserted = await supabase
    .from('chat_messages')
    .insert({
      conversation_id: conversationId,
      sender_id: actor.userId,
      sender_name: actor.displayName,
      body: parsed.body,
    })
    .select('id, sender_id, sender_name, body, created_at')
    .single()

  if (inserted.error || !inserted.data) {
    if (isMissingChatSchema(inserted.error)) {
      return { ok: false, status: 503, error: 'Der Chat ist noch nicht eingerichtet.' }
    }
    return { ok: false, status: 500, error: 'Die Nachricht konnte nicht gesendet werden.' }
  }

  const { data: participants } = await supabase
    .from('chat_participants')
    .select('user_id')
    .eq('conversation_id', conversationId)
  const recipientIds = chatNotifyRecipientIds({
    kind: thread.conversation.kind,
    senderId: actor.userId,
    participantIds: (participants ?? [])
      .map((row) => (typeof row.user_id === 'string' ? row.user_id : ''))
      .filter(Boolean),
  })
  const copy = chatNotificationCopy({ senderName: actor.displayName, conversationId })
  await notifyUsers(recipientIds, {
    type: copy.type,
    title: copy.title,
    body: copy.body,
    href: copy.href,
    metadata: { conversationId, kind: thread.conversation.kind },
    dedupeKey: `chat:${inserted.data.id}`,
  }).catch(() => undefined)

  return {
    ok: true,
    message: {
      id: inserted.data.id,
      senderId: actor.userId,
      senderName: actor.displayName,
      body: parsed.body,
      createdAt: typeof inserted.data.created_at === 'string' ? inserted.data.created_at : new Date().toISOString(),
      mine: true,
    },
  }
}

export async function startChatConversation(
  actor: ChatActor,
  input: { kind: ChatKind; companyId?: string | null; otherUserId?: string | null },
): Promise<{ ok: true; conversationId: string } | { ok: false; status: number; error: string }> {
  if (actor.viewAsActive) return { ok: false, status: 403, error: 'In der Kunden-Ansicht wird nichts angelegt.' }

  const supabase = await createClient()
  const writer = serviceClientOrNull()
  const roles = await loadRoleRows(writer ?? supabase)
  const staffIds = internalStaffIds(roles)

  if (input.kind === 'note') {
    if (!actor.isInternalStaff) return { ok: false, status: 403, error: 'Nur das AWG-Team darf eine eigene Notiz anlegen.' }
  } else if (input.kind === 'internal') {
    const other = input.otherUserId ?? ''
    if (
      !staffMayStartInternalChat({
        actorId: actor.userId,
        actorIsInternalStaff: actor.isInternalStaff,
        targetId: other,
        targetIsInternalStaff: staffIds.includes(other),
      })
    ) {
      return { ok: false, status: 403, error: 'Interne Unterhaltungen gibt es nur im AWG-Team.' }
    }
  } else if (input.kind === 'customer') {
    const companyId = input.companyId ?? ''
    const other = input.otherUserId ?? ''
    if (!isChatUuid(companyId) || !isChatUuid(other)) {
      return { ok: false, status: 400, error: 'Firma oder Person fehlt.' }
    }
    const { data: projects } = await (writer ?? supabase).from('projects').select('id').eq('company_id', companyId)
    const projectIds = (projects ?? []).map((row) => row.id).filter((id): id is string => typeof id === 'string')
    const customers = customerUserIdsForCompany(roles, projectIds)
    if (actor.isInternalStaff) {
      if (!staffMayStartCustomerChat({ actorIsInternalStaff: true, targetIsCompanyCustomer: customers.includes(other) })) {
        return { ok: false, status: 403, error: 'Diese Person gehört nicht zu der Firma.' }
      }
    } else {
      if (!customers.includes(actor.userId)) {
        return { ok: false, status: 403, error: 'Kein Zugriff auf den Chat dieser Firma.' }
      }
      const allowed = await supabase.rpc('customer_may_start_chat_with', {
        p_company_id: companyId,
        p_staff_user_id: other,
      })
      if (allowed.error || allowed.data !== true) {
        return { ok: false, status: 403, error: 'Mit dieser Person kannst du keine Unterhaltung starten.' }
      }
    }
  } else {
    return { ok: false, status: 400, error: 'Unbekannte Unterhaltungsart.' }
  }

  const otherId = input.kind === 'note' ? actor.userId : (input.otherUserId ?? '')
  const names = await namesByUserId([actor.userId, otherId])
  const started = await supabase.rpc('start_chat_conversation', {
    p_kind: input.kind,
    p_company_id: input.kind === 'customer' ? input.companyId : null,
    p_other_user_id: input.kind === 'note' ? null : otherId,
    p_own_name: names.get(actor.userId) ?? actor.displayName,
    p_other_name: names.get(otherId) ?? (input.kind === 'customer' && actor.isInternalStaff ? 'Kunde' : 'AWG'),
  })

  if (started.error || typeof started.data !== 'string') {
    if (isMissingChatSchema(started.error)) {
      return { ok: false, status: 503, error: 'Der Chat ist noch nicht eingerichtet.' }
    }
    return { ok: false, status: 400, error: started.error?.message || 'Die Unterhaltung konnte nicht geöffnet werden.' }
  }
  return { ok: true, conversationId: started.data }
}

async function loadAssigneeIds(client: ServerClient | ServiceClient, companyId: string): Promise<string[]> {
  const { data, error } = await client.from('company_chat_assignees').select('user_id').eq('company_id', companyId)
  if (error) return []
  return (data ?? []).map((row) => row.user_id).filter((id): id is string => typeof id === 'string')
}

export async function loadChatStartOptions(actor: ChatActor): Promise<{
  schemaReady: boolean
  companies: { id: string; name: string }[]
  team: ChatPerson[]
  customerStaff: ChatPerson[]
  fallbackAdmins: boolean
  customerCompanyId: string | null
}> {
  const empty = {
    schemaReady: true,
    companies: [] as { id: string; name: string }[],
    team: [] as ChatPerson[],
    customerStaff: [] as ChatPerson[],
    fallbackAdmins: false,
    customerCompanyId: null as string | null,
  }
  if (actor.viewAsActive) return empty

  const supabase = await createClient()
  const writer = serviceClientOrNull()
  const probe = await supabase.from('chat_conversations').select('id').limit(1)
  if (probe.error && isMissingChatSchema(probe.error)) {
    return { ...empty, schemaReady: false }
  }

  const roles = await loadRoleRows(writer ?? supabase)
  const staffIds = internalStaffIds(roles)
  const adminIds = adminStaffIds(roles)
  const names = await namesByUserId(staffIds)

  if (actor.isInternalStaff) {
    const { data: companies } = await supabase.from('companies').select('id, name').order('name', { ascending: true })
    return {
      schemaReady: true,
      companies: (companies ?? [])
        .filter((row) => typeof row.id === 'string' && typeof row.name === 'string')
        .map((row) => ({ id: row.id, name: row.name })),
      team: staffIds
        .filter((id) => id !== actor.userId)
        .map((id) => ({ userId: id, name: names.get(id) ?? 'AWG' }))
        .sort((a, b) => a.name.localeCompare(b.name, 'de')),
      customerStaff: [],
      fallbackAdmins: false,
      customerCompanyId: null,
    }
  }

  const userRoles = await getUserProjectRoles()
  const companyId =
    userRoles
      .map((row) => unwrapOne(unwrapOne(row.projects)?.companies)?.id)
      .find((id): id is string => typeof id === 'string' && Boolean(id)) ?? null
  if (!companyId) return empty

  const listed = await supabase.rpc('list_customer_chat_staff', { p_company_id: companyId })
  const choiceIds = (listed.data ?? [])
    .map((row: { user_id?: unknown } | string) => (typeof row === 'string' ? row : row.user_id))
    .filter((id: unknown): id is string => typeof id === 'string')
  const assignees = await loadAssigneeIds(supabase, companyId)
  const choices = customerStaffChoices({
    assigneeIds: assignees,
    staffIds: choiceIds.length > 0 ? choiceIds : staffIds,
    adminIds: choiceIds.length > 0 ? choiceIds : adminIds,
  })
  const staffNames = await namesByUserId(choices.ids)
  return {
    schemaReady: true,
    companies: [],
    team: [],
    customerStaff: choices.ids
      .map((id) => ({ userId: id, name: staffNames.get(id) ?? names.get(id) ?? 'AWG' }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de')),
    fallbackAdmins: assignees.length === 0,
    customerCompanyId: companyId,
  }
}

export async function loadCompanyPeople(actor: ChatActor, companyId: string): Promise<ChatPerson[]> {
  if (!actor.isInternalStaff || !isChatUuid(companyId) || actor.viewAsActive) return []
  const writer = serviceClientOrNull()
  const supabase = writer ?? (await createClient())
  const { data: projects } = await supabase.from('projects').select('id').eq('company_id', companyId)
  const projectIds = (projects ?? []).map((row) => row.id).filter((id): id is string => typeof id === 'string')
  if (projectIds.length === 0) return []
  const { data: roles } = await supabase
    .from('user_project_roles')
    .select('user_id, role, project_id')
    .in('project_id', projectIds)
  const ids = customerUserIdsForCompany(roles, projectIds)
  const names = await namesByUserId(ids)
  return ids
    .map((id) => ({ userId: id, name: names.get(id) ?? 'Kunde' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export async function loadCompanyAssignees(companyId: string): Promise<{
  schemaReady: boolean
  assigneeIds: string[]
  team: ChatPerson[]
}> {
  if (!isChatUuid(companyId)) return { schemaReady: true, assigneeIds: [], team: [] }
  const supabase = await createClient()
  const writer = serviceClientOrNull()
  const assignees = await supabase.from('company_chat_assignees').select('user_id').eq('company_id', companyId)
  if (assignees.error && isMissingChatSchema(assignees.error)) {
    return { schemaReady: false, assigneeIds: [], team: [] }
  }
  const roles = await loadRoleRows(writer ?? supabase)
  const staffIds = internalStaffIds(roles)
  const names = await namesByUserId(staffIds)
  return {
    schemaReady: true,
    assigneeIds: (assignees.data ?? []).map((row) => row.user_id).filter((id): id is string => typeof id === 'string'),
    team: staffIds
      .map((id) => ({ userId: id, name: names.get(id) ?? 'AWG' }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de')),
  }
}

export async function saveCompanyAssignees(
  actor: ChatActor,
  companyId: string,
  userIds: string[],
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!actor.isAdmin) return { ok: false, status: 403, error: 'Nur AWG Admin darf Zuständige setzen.' }
  if (!isChatUuid(companyId)) return { ok: false, status: 400, error: 'Die Firma fehlt.' }

  const supabase = await createClient()
  const writer = serviceClientOrNull()
  const roles = await loadRoleRows(writer ?? supabase)
  const staffIds = new Set(internalStaffIds(roles))
  const next = [...new Set(userIds.filter((id) => isChatUuid(id) && staffIds.has(id)))]

  const current = await supabase.from('company_chat_assignees').select('user_id').eq('company_id', companyId)
  if (current.error) {
    if (isMissingChatSchema(current.error)) {
      return { ok: false, status: 503, error: 'Der Chat ist noch nicht eingerichtet.' }
    }
    return { ok: false, status: 500, error: 'Zuständige konnten nicht geladen werden.' }
  }

  const existing = new Set(
    (current.data ?? []).map((row) => row.user_id).filter((id): id is string => typeof id === 'string'),
  )
  const toAdd = next.filter((id) => !existing.has(id))
  const toRemove = [...existing].filter((id) => !next.includes(id))

  if (toRemove.length > 0) {
    const removed = await supabase.from('company_chat_assignees').delete().eq('company_id', companyId).in('user_id', toRemove)
    if (removed.error) return { ok: false, status: 500, error: 'Zuständige konnten nicht gespeichert werden.' }
  }
  if (toAdd.length > 0) {
    const inserted = await supabase.from('company_chat_assignees').insert(
      toAdd.map((userId) => ({
        company_id: companyId,
        user_id: userId,
        assigned_by: actor.userId,
      })),
    )
    if (inserted.error) return { ok: false, status: 500, error: 'Zuständige konnten nicht gespeichert werden.' }
  }
  return { ok: true }
}

export async function hideOrDeleteChatConversation(
  actor: ChatActor,
  conversationId: string,
): Promise<{ ok: true; deleted: boolean } | { ok: false; status: number; error: string }> {
  if (!isChatUuid(conversationId)) return { ok: false, status: 400, error: 'Die Unterhaltung fehlt.' }
  if (actor.viewAsActive) return { ok: false, status: 403, error: 'In der Kunden-Ansicht wird nichts gelöscht.' }

  const thread = await loadChatThread(actor, conversationId)
  if (!thread.ok) return thread

  const supabase = await createClient()
  const { data: participants } = await supabase
    .from('chat_participants')
    .select('user_id')
    .eq('conversation_id', conversationId)
  const participantIds = (participants ?? [])
    .map((row) => (typeof row.user_id === 'string' ? row.user_id : ''))
    .filter(Boolean)

  if (thread.conversation.kind === 'note') {
    if (!canDeleteOwnNote({ userId: actor.userId, participantIds, kind: 'note' })) {
      return { ok: false, status: 403, error: 'Nur deine eigene Notiz darf endgültig gelöscht werden.' }
    }
    const removed = await supabase.rpc('delete_own_chat_note', { p_conversation_id: conversationId })
    if (removed.error) {
      if (isMissingChatSchema(removed.error)) {
        return { ok: false, status: 503, error: 'Das Löschen ist noch nicht eingerichtet.' }
      }
      return { ok: false, status: 400, error: removed.error.message || 'Die Notiz konnte nicht gelöscht werden.' }
    }
    return { ok: true, deleted: true }
  }

  if (!canHideConversation({ userId: actor.userId, participantIds, kind: thread.conversation.kind })) {
    return { ok: false, status: 403, error: 'Du kannst nur deine eigenen Gespräche aus der Liste nehmen.' }
  }
  const hidden = await supabase.rpc('hide_chat_conversation', { p_conversation_id: conversationId })
  if (hidden.error) {
    if (isMissingChatSchema(hidden.error)) {
      return { ok: false, status: 503, error: 'Das Löschen ist noch nicht eingerichtet.' }
    }
    return { ok: false, status: 400, error: hidden.error.message || 'Das Gespräch konnte nicht ausgeblendet werden.' }
  }
  return { ok: true, deleted: false }
}
