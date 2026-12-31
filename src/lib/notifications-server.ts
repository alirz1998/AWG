import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { getAuthUser, getUserProjectRoles } from '@/lib/auth-session'
import { primaryStaffRole } from '@/lib/permissions'
import { getMetricoolScheduledPosts, metricoolConfigured } from '@/lib/metricool'
import { metricoolBrandFetchAllowed } from '@/lib/metricool-client-brands'
import { monthBounds, shiftMonth, viennaMonthKey, type MetricoolPost } from '@/lib/metricool-model'
import {
  NOTIFICATION_LIST_LIMIT,
  collectPublishedNotices,
  isMissingNotificationsTable,
  isMissingPushSubscriptionsTable,
  notificationFromRow,
  safeNotificationHref,
  staffRecipientIds,
  type NotificationRecord,
  type PublishedBrand,
  type PublishedPostNotice,
} from '@/lib/notifications'
import { sendWebPushToSubscriptions, type PushPayload } from '@/lib/web-push'

const SYNC_THROTTLE_MS = 90_000

type ServiceClient = ReturnType<typeof createServiceClient>

let lastSyncAt = 0
let syncInFlight: Promise<PublishedSyncResult> | null = null

export type PublishedSyncResult = {
  ok: boolean
  skipped: boolean
  created: number
  pushed: number
  reason?: string
}

export async function requireNotificationStaff(): Promise<
  { ok: true; userId: string } | { ok: false; status: 401 | 403 }
> {
  const user = await getAuthUser()
  if (!user) return { ok: false, status: 401 }
  const roles = await getUserProjectRoles()
  const staffRole = primaryStaffRole(roles)
  if (staffRole !== 'awg_admin' && staffRole !== 'awg_team') {
    return { ok: false, status: 403 }
  }
  return { ok: true, userId: user.id }
}

export async function requireNotificationUser(): Promise<
  { ok: true; userId: string; staff: boolean } | { ok: false; status: 401 | 403 }
> {
  const user = await getAuthUser()
  if (!user) return { ok: false, status: 401 }
  const roles = await getUserProjectRoles()
  const staffRole = primaryStaffRole(roles)
  if (staffRole === 'buchhaltung') return { ok: false, status: 403 }
  const staff = staffRole === 'awg_admin' || staffRole === 'awg_team'
  if (!staff && roles.every((row) => !row.project_id)) {
    return { ok: false, status: 403 }
  }
  return { ok: true, userId: user.id, staff }
}

export async function notifyUsers(
  userIds: string[],
  notice: {
    type: string
    title: string
    body: string | null
    href: string | null
    metadata: Record<string, unknown>
    dedupeKey: string | null
  },
): Promise<void> {
  const writer = serviceClientOrNull()
  if (!writer || userIds.length === 0) return
  const inserted = await insertNotifications(
    writer,
    userIds.map((userId) => ({
      user_id: userId,
      type: notice.type,
      title: notice.title,
      body: notice.body,
      href: notice.href,
      metadata: notice.metadata,
      dedupe_key: notice.dedupeKey,
    })),
  )
  if (!inserted.ok || inserted.rows.length === 0) return
  await deliverPush(
    writer,
    inserted.rows.map((row) => row.userId),
    {
      title: notice.title,
      body: notice.body ?? '',
      href: notice.href ?? '/dashboard',
    },
  )
}

export async function listOwnNotifications(userId: string): Promise<{
  schemaReady: boolean
  notifications: NotificationRecord[]
  unreadCount: number
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, title, body, href, read_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(NOTIFICATION_LIST_LIMIT)

  if (error) {
    if (isMissingNotificationsTable(error)) {
      return { schemaReady: false, notifications: [], unreadCount: 0 }
    }
    return { schemaReady: true, notifications: [], unreadCount: 0 }
  }

  const notifications = (data ?? [])
    .map((row) => notificationFromRow(row))
    .filter((row): row is NotificationRecord => Boolean(row))

  const unread = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null)

  return {
    schemaReady: true,
    notifications,
    unreadCount: unread.error ? notifications.filter((item) => !item.readAt).length : (unread.count ?? 0),
  }
}

export async function markNotificationsRead(
  userId: string,
  input: { id?: string; all?: boolean },
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const supabase = await createClient()
  const now = new Date().toISOString()
  let query = supabase.from('notifications').update({ read_at: now }).eq('user_id', userId).is('read_at', null)
  if (!input.all) {
    if (!input.id) return { ok: false, status: 400, error: 'Die Benachrichtigung fehlt.' }
    query = query.eq('id', input.id)
  }
  const { error } = await query
  if (error) {
    if (isMissingNotificationsTable(error)) {
      return { ok: false, status: 503, error: 'Benachrichtigungen sind noch nicht eingerichtet.' }
    }
    return { ok: false, status: 500, error: 'Die Benachrichtigung konnte nicht aktualisiert werden.' }
  }
  return { ok: true }
}

export async function savePushSubscription(
  userId: string,
  input: { endpoint: string; p256dh: string; auth: string; userAgent: string | null },
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const service = serviceClientOrNull()
  const supabase = service ?? (await createClient())
  if (service) {
    await service.from('push_subscriptions').delete().eq('endpoint', input.endpoint).neq('user_id', userId)
  }
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
      user_agent: input.userAgent,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'endpoint' },
  )
  if (error) {
    if (isMissingPushSubscriptionsTable(error)) {
      return { ok: false, status: 503, error: 'Handy-Push ist noch nicht eingerichtet.' }
    }
    return { ok: false, status: 500, error: 'Handy-Push konnte nicht gespeichert werden.' }
  }
  return { ok: true }
}

export async function deletePushSubscription(
  userId: string,
  endpoint: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const supabase = await createClient()
  const { error } = await supabase.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', endpoint)
  if (error) {
    if (isMissingPushSubscriptionsTable(error)) {
      return { ok: false, status: 503, error: 'Handy-Push ist noch nicht eingerichtet.' }
    }
    return { ok: false, status: 500, error: 'Handy-Push konnte nicht beendet werden.' }
  }
  return { ok: true }
}

export async function createTestNotification(
  userId: string,
): Promise<{ ok: true; notification: NotificationRecord } | { ok: false; status: number; error: string }> {
  const writer = serviceClientOrNull()
  if (!writer) {
    return { ok: false, status: 503, error: 'Benachrichtigungen brauchen den Server-Schlüssel.' }
  }
  const created = await insertNotifications(writer, [
    {
      user_id: userId,
      type: 'test',
      title: 'Test-Benachrichtigung',
      body: 'In-App und Handy-Push sind bereit.',
      href: '/dashboard',
      metadata: { source: 'test' },
      dedupe_key: null,
    },
  ])
  if (!created.ok) return created
  const notification = created.rows[0]
  if (!notification) {
    return { ok: false, status: 500, error: 'Die Test-Benachrichtigung konnte nicht angelegt werden.' }
  }
  await deliverPush(writer, [userId], {
    title: notification.title,
    body: notification.body ?? '',
    href: notification.href ?? '/dashboard',
  })
  return { ok: true, notification }
}

export async function syncPublishedPostNotifications(options?: {
  force?: boolean
}): Promise<PublishedSyncResult> {
  const now = Date.now()
  if (!options?.force && now - lastSyncAt < SYNC_THROTTLE_MS) {
    return { ok: true, skipped: true, created: 0, pushed: 0, reason: 'throttled' }
  }
  if (syncInFlight) return syncInFlight
  syncInFlight = runPublishedSync()
    .then((result) => {
      lastSyncAt = Date.now()
      return result
    })
    .finally(() => {
      syncInFlight = null
    })
  return syncInFlight
}

async function runPublishedSync(): Promise<PublishedSyncResult> {
  const writer = serviceClientOrNull()
  if (!writer) {
    return { ok: true, skipped: true, created: 0, pushed: 0, reason: 'missing_service_role' }
  }
  if (!metricoolConfigured()) {
    return { ok: true, skipped: true, created: 0, pushed: 0, reason: 'metricool_unconfigured' }
  }

  const recipients = await loadStaffRecipientIds(writer)
  if (recipients.length === 0) {
    return { ok: true, skipped: true, created: 0, pushed: 0, reason: 'no_staff' }
  }

  const brands = await loadLinkedBrands(writer)
  if (brands === 'missing_table') {
    return { ok: true, skipped: true, created: 0, pushed: 0, reason: 'schema_missing' }
  }

  const now = new Date()
  const months = monthsForRecentWindow(now)
  const notices: PublishedPostNotice[] = []
  for (const brand of brands) {
    if (!metricoolBrandFetchAllowed(brand.blogId)) continue
    const posts = await loadBrandPosts(brand.blogId, months)
    notices.push(...collectPublishedNotices(brand, posts, now))
  }

  if (notices.length === 0) {
    return { ok: true, skipped: false, created: 0, pushed: 0 }
  }

  let created = 0
  let pushed = 0
  for (const notice of notices) {
    const rows = recipients.map((userId) => ({
      user_id: userId,
      type: notice.type,
      title: notice.title,
      body: notice.body,
      href: notice.href,
      metadata: notice.metadata,
      dedupe_key: notice.dedupeKey,
    }))
    const inserted = await insertNotifications(writer, rows)
    if (!inserted.ok) {
      if (inserted.status === 503) {
        return { ok: true, skipped: true, created, pushed, reason: 'schema_missing' }
      }
      continue
    }
    created += inserted.rows.length
    const freshUserIds = inserted.rows.map((row) => row.userId)
    if (freshUserIds.length === 0) continue
    const delivery = await deliverPush(writer, freshUserIds, {
      title: notice.title,
      body: notice.body,
      href: notice.href,
    })
    pushed += delivery
  }

  return { ok: true, skipped: false, created, pushed }
}

function monthsForRecentWindow(now: Date): string[] {
  const current = viennaMonthKey(now)
  const previous = shiftMonth(current, -1)
  return previous === current ? [current] : [previous, current]
}

async function loadBrandPosts(blogId: string, months: string[]): Promise<MetricoolPost[]> {
  const results = await Promise.all(
    months.map((month) => {
      const range = monthBounds(month)
      return getMetricoolScheduledPosts(blogId, range.start, range.end)
    }),
  )
  const posts: MetricoolPost[] = []
  const seen = new Set<string>()
  for (const result of results) {
    if (!result.configured) continue
    for (const post of result.posts) {
      const key = post.id || post.uuid || ''
      if (!key || seen.has(key)) continue
      seen.add(key)
      posts.push(post)
    }
  }
  return posts
}

async function loadLinkedBrands(writer: ServiceClient): Promise<PublishedBrand[] | 'missing_table'> {
  const withBlog = await writer.from('companies').select('id, name, metricool_blog_id')
  if (withBlog.error) {
    if ((withBlog.error.message ?? '').toLowerCase().includes('metricool_blog_id')) return []
    return []
  }
  const brands: PublishedBrand[] = []
  for (const row of withBlog.data ?? []) {
    const companyId = typeof row.id === 'string' ? row.id : ''
    const companyName = typeof row.name === 'string' && row.name.trim() ? row.name.trim() : 'Kunde'
    const blogId = typeof row.metricool_blog_id === 'string' ? row.metricool_blog_id.trim() : ''
    if (!companyId || !blogId) continue
    brands.push({ companyId, companyName, blogId })
  }
  return brands
}

async function loadStaffRecipientIds(writer: ServiceClient): Promise<string[]> {
  const { data, error } = await writer
    .from('user_project_roles')
    .select('user_id, role')
    .in('role', ['awg_admin', 'awg_team'])
  if (error) return []
  return staffRecipientIds(data)
}

async function insertNotifications(
  writer: ServiceClient,
  rows: Array<{
    user_id: string
    type: string
    title: string
    body: string | null
    href: string | null
    metadata: Record<string, unknown>
    dedupe_key: string | null
  }>,
): Promise<
  | { ok: true; rows: Array<NotificationRecord & { userId: string }> }
  | { ok: false; status: number; error: string }
> {
  if (rows.length === 0) return { ok: true, rows: [] }

  const withDedupe = rows.filter((row) => row.dedupe_key)
  const existing = new Set<string>()
  if (withDedupe.length > 0) {
    const keys = [...new Set(withDedupe.map((row) => row.dedupe_key).filter((key): key is string => Boolean(key)))]
    const userIds = [...new Set(withDedupe.map((row) => row.user_id))]
    const found = await writer
      .from('notifications')
      .select('user_id, dedupe_key')
      .in('user_id', userIds)
      .in('dedupe_key', keys)
    if (found.error) {
      if (isMissingNotificationsTable(found.error)) {
        return { ok: false, status: 503, error: 'Benachrichtigungen sind noch nicht eingerichtet.' }
      }
      return { ok: false, status: 500, error: 'Benachrichtigungen konnten nicht geprüft werden.' }
    }
    for (const row of found.data ?? []) {
      if (typeof row.user_id === 'string' && typeof row.dedupe_key === 'string') {
        existing.add(`${row.user_id}:${row.dedupe_key}`)
      }
    }
  }

  const fresh = rows.filter((row) => !row.dedupe_key || !existing.has(`${row.user_id}:${row.dedupe_key}`))
  if (fresh.length === 0) return { ok: true, rows: [] }

  const inserted = await writer
    .from('notifications')
    .insert(fresh)
    .select('id, user_id, type, title, body, href, read_at, created_at')

  if (inserted.error) {
    if (isMissingNotificationsTable(inserted.error)) {
      return { ok: false, status: 503, error: 'Benachrichtigungen sind noch nicht eingerichtet.' }
    }
    if (inserted.error.code === '23505') {
      return { ok: true, rows: [] }
    }
    return { ok: false, status: 500, error: 'Die Benachrichtigung konnte nicht angelegt werden.' }
  }

  const mapped: Array<NotificationRecord & { userId: string }> = []
  for (const row of inserted.data ?? []) {
    const notification = notificationFromRow(row)
    if (!notification || typeof row.user_id !== 'string') continue
    mapped.push({ ...notification, userId: row.user_id })
  }
  return { ok: true, rows: mapped }
}

async function deliverPush(writer: ServiceClient, userIds: string[], payload: PushPayload): Promise<number> {
  if (userIds.length === 0) return 0
  const { data, error } = await writer
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth, user_id')
    .in('user_id', userIds)
  if (error || !data) return 0

  const subscriptions = data
    .filter(
      (row) =>
        typeof row.endpoint === 'string' && typeof row.p256dh === 'string' && typeof row.auth === 'string',
    )
    .map((row) => ({
      endpoint: row.endpoint as string,
      p256dh: row.p256dh as string,
      auth: row.auth as string,
    }))

  const result = await sendWebPushToSubscriptions(subscriptions, {
    title: payload.title,
    body: payload.body,
    href: safeNotificationHref(payload.href) ?? '/dashboard',
  })
  if (result.expiredEndpoints.length > 0) {
    await writer.from('push_subscriptions').delete().in('endpoint', result.expiredEndpoints)
  }
  return result.sent
}

function serviceClientOrNull(): ServiceClient | null {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null
  try {
    return createServiceClient()
  } catch {
    return null
  }
}
