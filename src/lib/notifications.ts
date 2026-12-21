import { postFormat } from '@/lib/content-kalender-present'
import { contentKalenderHref } from '@/lib/content-kalender-types'
import {
  formatViennaTime,
  isPublishedPost,
  networkMeta,
  postApprovalKey,
  viennaDateKey,
  viennaMonthKey,
  type MetricoolPost,
} from '@/lib/metricool-model'

export const PUBLISHED_POST_WINDOW_MS = 24 * 60 * 60 * 1000
export const NOTIFICATION_LIST_LIMIT = 40

export type NotificationRecord = {
  id: string
  type: string
  title: string
  body: string | null
  href: string | null
  readAt: string | null
  createdAt: string
}

export type PublishedBrand = {
  companyId: string
  companyName: string
  blogId: string
}

export type PublishedPostNotice = {
  dedupeKey: string
  type: 'published_post'
  title: string
  body: string
  href: string
  metadata: {
    companyId: string
    blogId: string
    postKey: string
    format: string
    publishedAt: string
  }
}

export function isMissingNotificationsTable(error: { message?: string; code?: string } | null): boolean {
  return isMissingRelation(error, 'notifications')
}

export function isMissingPushSubscriptionsTable(error: { message?: string; code?: string } | null): boolean {
  return isMissingRelation(error, 'push_subscriptions')
}

export function safeNotificationHref(value: string | null | undefined): string | null {
  if (!value) return null
  const href = value.trim()
  if (!href.startsWith('/') || href.startsWith('//')) return null
  if (href.includes('\\') || href.includes('://')) return null
  if (/[\u0000-\u001f\u007f]/.test(href)) return null
  return href.slice(0, 400)
}

export function notificationFromRow(row: {
  id?: unknown
  type?: unknown
  title?: unknown
  body?: unknown
  href?: unknown
  read_at?: unknown
  created_at?: unknown
}): NotificationRecord | null {
  if (typeof row.id !== 'string' || !row.id) return null
  if (typeof row.type !== 'string' || !row.type) return null
  if (typeof row.title !== 'string' || !row.title) return null
  if (typeof row.created_at !== 'string' || !row.created_at) return null
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: typeof row.body === 'string' && row.body.trim() ? row.body : null,
    href: safeNotificationHref(typeof row.href === 'string' ? row.href : null),
    readAt: typeof row.read_at === 'string' && row.read_at ? row.read_at : null,
    createdAt: row.created_at,
  }
}

export function formatNotificationTime(iso: string, now: Date = new Date()): string {
  const then = Date.parse(iso)
  if (Number.isNaN(then)) return ''
  const delta = now.getTime() - then
  if (delta < 45_000) return 'Gerade eben'
  if (delta < 60 * 60_000) {
    const minutes = Math.max(1, Math.round(delta / 60_000))
    return `vor ${minutes} Min.`
  }
  if (delta < 24 * 60 * 60_000 && viennaDateKey(iso) === viennaDateKey(now.toISOString())) {
    const hours = Math.max(1, Math.round(delta / 3_600_000))
    return `vor ${hours} Std.`
  }
  const yesterday = new Date(now.getTime() - 24 * 60 * 60_000)
  if (viennaDateKey(iso) === viennaDateKey(yesterday.toISOString())) {
    return `Gestern, ${formatViennaTime(iso)} Uhr`
  }
  return new Intl.DateTimeFormat('de-AT', {
    timeZone: 'Europe/Vienna',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(then))
}

export function publishedNoticeTitle(post: MetricoolPost): string {
  const format = postFormat(post)
  if (format.id === 'reel') return 'Reel veröffentlicht'
  if (format.id === 'story') return 'Story veröffentlicht'
  return 'Beitrag veröffentlicht'
}

export function publishedDedupeKey(blogId: string, post: { uuid: string | null; id: string }): string {
  return `published:${blogId}:${postApprovalKey(post)}`.slice(0, 240)
}

export function isRecentlyPublishedPost(
  post: MetricoolPost,
  now: Date = new Date(),
  windowMs: number = PUBLISHED_POST_WINDOW_MS,
): boolean {
  if (!isPublishedPost(post, now)) return false
  const when = Date.parse(post.dateTime)
  if (Number.isNaN(when)) return false
  if (when > now.getTime()) return post.status === 'Veröffentlicht'
  return now.getTime() - when <= windowMs
}

export function publishedPostNotice(
  brand: PublishedBrand,
  post: MetricoolPost,
  now: Date = new Date(),
): PublishedPostNotice | null {
  if (!isRecentlyPublishedPost(post, now)) return null
  const format = postFormat(post)
  const platforms = post.networks.map((network) => networkMeta(network).label).filter(Boolean)
  const platformLabel = platforms.length > 0 ? platforms.join(', ') : 'Content-Kalender'
  const time = formatViennaTime(post.dateTime)
  const day = viennaDateKey(post.dateTime)
  const whenLabel = time ? `${formatDayLabel(day)} · ${time} Uhr` : formatDayLabel(day)
  const month = viennaMonthKey(new Date(post.dateTime))
  return {
    dedupeKey: publishedDedupeKey(brand.blogId, post),
    type: 'published_post',
    title: publishedNoticeTitle(post),
    body: `${brand.companyName} · ${platformLabel} · ${whenLabel}`,
    href:
      safeNotificationHref(
        contentKalenderHref({
          companyId: brand.companyId,
          month,
          ansicht: 'liste',
        }),
      ) ?? '/content-kalender',
    metadata: {
      companyId: brand.companyId,
      blogId: brand.blogId,
      postKey: postApprovalKey(post),
      format: format.id,
      publishedAt: post.dateTime,
    },
  }
}

export function collectPublishedNotices(
  brand: PublishedBrand,
  posts: MetricoolPost[],
  now: Date = new Date(),
): PublishedPostNotice[] {
  const notices: PublishedPostNotice[] = []
  const seen = new Set<string>()
  for (const post of posts) {
    const notice = publishedPostNotice(brand, post, now)
    if (!notice || seen.has(notice.dedupeKey)) continue
    seen.add(notice.dedupeKey)
    notices.push(notice)
  }
  return notices
}

export function staffRecipientIds(
  rows: { user_id?: unknown; role?: unknown }[] | null | undefined,
): string[] {
  const ids = new Set<string>()
  for (const row of rows ?? []) {
    if (typeof row.user_id !== 'string' || !row.user_id) continue
    if (row.role === 'awg_admin' || row.role === 'awg_team') ids.add(row.user_id)
  }
  return [...ids]
}

export function cronBearerAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret) return false
  if (!header) return false
  const expected = `Bearer ${secret}`
  if (header.length !== expected.length) return false
  let mismatch = 0
  for (let index = 0; index < header.length; index += 1) {
    mismatch |= header.charCodeAt(index) ^ expected.charCodeAt(index)
  }
  return mismatch === 0
}

function formatDayLabel(day: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return day
  const [year, month, date] = day.split('-').map(Number)
  return new Intl.DateTimeFormat('de-AT', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  }).format(new Date(Date.UTC(year, month - 1, date)))
}

function isMissingRelation(error: { message?: string; code?: string } | null, table: string): boolean {
  if (!error) return false
  const code = error.code ?? ''
  if (code === '42P01' || code === 'PGRST205') return true
  const message = (error.message ?? '').toLowerCase()
  return (
    message.includes(table) &&
    (message.includes('does not exist') || message.includes('schema cache') || message.includes('could not find'))
  )
}
