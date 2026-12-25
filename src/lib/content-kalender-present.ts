import {
  NETWORK_ORDER,
  isPublishedPost,
  isVideoUrl,
  networkMeta,
  postApprovalKey,
  postFallsInDateRange,
  shiftDateKey,
  viennaDateKey,
  viennaMondayKey,
  viennaMonthKey,
  viennaTodayKey,
  type MetricoolPost,
  type MetricoolPostStatus,
  type PublicationClockPost,
} from '@/lib/metricool-model'
import type { CalendarAnsicht, ContentApproval } from '@/lib/content-kalender-types'

export type PostFormatId = 'post' | 'reel' | 'story' | 'karussell' | 'video'

export type PostFormat = {
  id: PostFormatId
  label: string
}

const STATUS_ORDER: MetricoolPostStatus[] = ['Entwurf', 'Zur Freigabe', 'Geplant', 'Veröffentlicht']

export type ApprovalFilter = 'alle' | 'needs' | 'approved' | 'changes'

export type ReviewKind = 'needs' | 'approved' | 'changes' | 'rejected' | 'published'

export type PostCardPresentation = {
  kind: ReviewKind
  label: string
  short: string
  bar: string
  dot: string
  pill: string
  published: boolean
}

/** Entwurf und „Zur Freigabe“ brauchen eine Kundenentscheidung. Eingeplante und veröffentlichte Beiträge nicht. */
export function postNeedsClientApproval(post: PublicationClockPost, now: Date = new Date()): boolean {
  if (isPublishedPost(post, now)) return false
  return post.draft || post.status === 'Zur Freigabe' || post.status === 'Entwurf'
}

/** Beiträge, die noch bevorstehen: geplant, Entwurf oder zur Freigabe. */
export function upcomingPosts(posts: MetricoolPost[], now: Date = new Date()): MetricoolPost[] {
  return posts.filter((post) => !isPublishedPost(post, now))
}

export function dayHasUpcomingPosts(posts: MetricoolPost[], now: Date = new Date()): boolean {
  return posts.some((post) => !isPublishedPost(post, now))
}

export function approvalGroup(
  approval: ContentApproval | undefined,
  post?: PublicationClockPost,
  now: Date = new Date(),
): Exclude<ApprovalFilter, 'alle'> {
  // Metricool-Status PENDING/PUBLISHED ist schon eingeplant bzw. live und zählt als freigegeben.
  if (post && !postNeedsClientApproval(post, now)) return 'approved'
  if (approval?.status === 'approved') return 'approved'
  if (approval?.status === 'changes_requested' || approval?.status === 'rejected') return 'changes'
  return 'needs'
}

const APPROVED_REVIEW = {
  kind: 'approved' as const,
  label: 'Freigegeben',
  short: 'Frei',
  bar: 'border-l-white/50',
  dot: 'bg-white/70',
  pill: 'border border-white/14 bg-white/5 text-[#f2f2f2]',
}

const PUBLISHED_CARD: PostCardPresentation = {
  kind: 'published',
  label: 'Veröffentlicht',
  short: 'Veröff.',
  bar: 'border-l-white/10',
  dot: 'bg-white/25',
  pill: 'border border-transparent bg-[#3f3e38] text-[#d8d6cc]',
  published: true,
}

export function postCardPresentation(
  approval: ContentApproval | undefined,
  post: PublicationClockPost,
  now: Date = new Date(),
): PostCardPresentation {
  if (isPublishedPost(post, now)) return PUBLISHED_CARD
  return { ...reviewPresentation(approval, post, now), published: false }
}

export function reviewPresentation(
  approval: ContentApproval | undefined,
  post?: PublicationClockPost,
  now: Date = new Date(),
): {
  kind: ReviewKind
  label: string
  short: string
  bar: string
  dot: string
  pill: string
} {
  if (post && isPublishedPost(post, now)) {
    return {
      kind: 'published',
      label: PUBLISHED_CARD.label,
      short: PUBLISHED_CARD.short,
      bar: PUBLISHED_CARD.bar,
      dot: PUBLISHED_CARD.dot,
      pill: PUBLISHED_CARD.pill,
    }
  }
  if (post && !postNeedsClientApproval(post, now)) return APPROVED_REVIEW
  if (approval?.status === 'approved') return APPROVED_REVIEW
  if (approval?.status === 'rejected') {
    return {
      kind: 'rejected',
      label: 'Abgelehnt',
      short: 'Abgelehnt',
      bar: 'border-l-white/35',
      dot: 'bg-white/45',
      pill: 'border border-white/14 bg-white/5 text-[#f2f2f2]',
    }
  }
  if (approval?.status === 'changes_requested') {
    return {
      kind: 'changes',
      label: 'Änderung gewünscht',
      short: 'Änderung',
      bar: 'border-l-white/40',
      dot: 'bg-white/55',
      pill: 'border border-white/14 bg-white/5 text-[#f2f2f2]',
    }
  }
  return {
    kind: 'needs',
    label: 'Zur Freigabe',
    short: 'Freigabe',
    bar: 'border-l-white/40',
    dot: 'bg-white/55',
    pill: 'border border-white/14 bg-white/8 text-[#f2f2f2]',
  }
}

export function publishText(post: MetricoolPost): string {
  if (post.autoPublish === true) return 'Veröffentlichung: Automatisch'
  if (post.autoPublish === false) return 'Veröffentlichung: Manuell'
  return 'Veröffentlichung: Nicht angegeben'
}

export function autoCardLabel(post: MetricoolPost, compact: boolean): string | null {
  if (post.autoPublish === true) return 'Auto'
  if (post.autoPublish === false) return compact ? 'Man.' : 'Manuell'
  return null
}

export function aiText(post: MetricoolPost): { text: string; tone: 'on' | 'off' | 'unknown' } {
  if (post.isAiGenerated === true) return { text: 'KI-Kennzeichnung: An', tone: 'on' }
  if (post.isAiGenerated === false) return { text: 'KI-Kennzeichnung: Aus', tone: 'off' }
  return { text: 'KI-Kennzeichnung: Nicht angegeben', tone: 'unknown' }
}

export function seedDemoApprovals(posts: MetricoolPost[]): Record<string, ContentApproval> {
  const now = Date.now()
  const map: Record<string, ContentApproval> = {}
  for (const post of posts) {
    const postKey = postApprovalKey(post)
    if (post.id.includes('demo-fb-ig')) {
      map[postKey] = {
        postKey,
        status: 'approved',
        comment: null,
        updatedByName: 'Lena Hofer',
        updatedAt: new Date(now - 1000 * 60 * 60 * 26).toISOString(),
      }
    } else if (post.id.includes('demo-li-empfehlung')) {
      map[postKey] = {
        postKey,
        status: 'changes_requested',
        comment: 'Bitte den letzten Satz kürzer fassen.',
        updatedByName: 'Lena Hofer',
        updatedAt: new Date(now - 1000 * 60 * 45).toISOString(),
      }
    }
  }
  return map
}

export function postFormat(post: MetricoolPost): PostFormat {
  const types = post.providers.map((provider) => (provider.postType ?? '').toLowerCase())
  if (types.some((type) => type.includes('story'))) return { id: 'story', label: 'Story' }
  if (types.some((type) => type.includes('reel'))) return { id: 'reel', label: 'Reel' }
  if (types.some((type) => type.includes('karussell') || type.includes('carousel') || type.includes('album'))) {
    return { id: 'karussell', label: 'Karussell' }
  }
  const stills = post.media.filter((url) => !isVideoUrl(url))
  if (stills.length > 1) return { id: 'karussell', label: 'Karussell' }
  if (types.some((type) => type.includes('video') || type.includes('short')) || post.media.some((url) => isVideoUrl(url))) {
    return { id: 'video', label: 'Video' }
  }
  return { id: 'post', label: 'Post' }
}

export function channelsIn(posts: MetricoolPost[]): string[] {
  const present = new Set<string>()
  for (const post of posts) {
    for (const network of post.networks) present.add(network)
  }
  const known = NETWORK_ORDER.filter((network) => present.has(network))
  const rest = [...present].filter((network) => !known.includes(network as (typeof NETWORK_ORDER)[number])).sort()
  return [...known, ...rest]
}

export function statusesIn(posts: MetricoolPost[], now: Date = new Date()): MetricoolPostStatus[] {
  const present = new Set(posts.map((post) => (isPublishedPost(post, now) ? 'Veröffentlicht' : post.status)))
  return STATUS_ORDER.filter((status) => present.has(status))
}

export function filterPosts(
  posts: MetricoolPost[],
  channel: string,
  status: MetricoolPostStatus | 'alle',
  approval: ApprovalFilter = 'alle',
  approvals: Record<string, ContentApproval> = {},
  now: Date = new Date(),
): MetricoolPost[] {
  return posts.filter((post) => {
    if (channel !== 'alle' && !post.networks.includes(channel)) return false
    const liveStatus = isPublishedPost(post, now) ? 'Veröffentlicht' : post.status
    if (status !== 'alle' && liveStatus !== status) return false
    if (approval !== 'alle' && approvalGroup(approvals[postApprovalKey(post)], post, now) !== approval) return false
    return true
  })
}

export function weekMetricLabel(
  posts: MetricoolPost[],
  ansicht: CalendarAnsicht,
  week: string | null,
  month: string,
  now: Date = new Date(),
): string {
  const open = upcomingPosts(posts, now)
  if (ansicht === 'woche') {
    const monday = week ?? viennaMondayKey()
    const current = monday === viennaMondayKey()
    return countLabel(open.length, current ? 'diese Woche' : 'in dieser Woche')
  }

  const monday = viennaMondayKey()
  const end = shiftDateKey(monday, 6)
  const weekTouchesMonth = monday.slice(0, 7) === month || end.slice(0, 7) === month
  if (weekTouchesMonth) {
    const count = open.filter((post) => postFallsInDateRange(post, monday, end)).length
    return countLabel(count, 'diese Woche')
  }
  return countLabel(open.length, 'in diesem Monat')
}

export function channelLabel(network: string): string {
  return networkMeta(network).label
}

function countLabel(count: number, period: string): string {
  const noun = count === 1 ? 'Beitrag' : 'Beiträge'
  return `${count} ${noun} ${period}`
}

/** Kurzer jüngerer Zeitraum für veröffentlichte Beiträge in der Liste. */
export const LIST_PUBLISHED_RECENT_DAYS = 14

export type ListSortMode = 'aktuell' | 'datum'

export type CalendarListDay = {
  day: string
  posts: MetricoolPost[]
}

export type CalendarListPlan = {
  sort: ListSortMode
  /** Tage, die beim Öffnen oben stehen: heute und das Kommende bzw. der aktuelle Tag. */
  leadDays: CalendarListDay[]
  /** Kommende Tage unter dem aktuellen Block. */
  followDays: CalendarListDay[]
  /** Veröffentlichte bzw. spätere Tage, die oberhalb nachgeladen werden. */
  aboveRecentDays: CalendarListDay[]
  aboveOlderDays: CalendarListDay[]
  /** Nur bei umgekehrter Sortierung: Veröffentlichte unterhalb, auf Wunsch. */
  belowRecentDays: CalendarListDay[]
  belowOlderDays: CalendarListDay[]
}

export function publishedRecentStartKey(now: Date = new Date()): string {
  return shiftDateKey(viennaTodayKey(now), 1 - LIST_PUBLISHED_RECENT_DAYS)
}

export function compareCalendarPosts(a: MetricoolPost, b: MetricoolPost): number {
  return a.dateTime.localeCompare(b.dateTime) || a.id.localeCompare(b.id)
}

export function groupPostsByViennaDay(posts: MetricoolPost[], descending = false): CalendarListDay[] {
  const ordered = [...posts].sort((a, b) => {
    const cmp = compareCalendarPosts(a, b)
    return descending ? -cmp : cmp
  })
  const groups = new Map<string, MetricoolPost[]>()
  for (const post of ordered) {
    const day = viennaDateKey(post.dateTime)
    const list = groups.get(day)
    if (list) list.push(post)
    else groups.set(day, [post])
  }
  return [...groups.entries()].map(([day, dayPosts]) => ({ day, posts: dayPosts }))
}

export function splitPublishedByRecentWindow(
  published: MetricoolPost[],
  now: Date = new Date(),
  shortWindow = true,
): { recent: MetricoolPost[]; older: MetricoolPost[] } {
  if (!shortWindow) return { recent: published, older: [] }
  const start = publishedRecentStartKey(now)
  const recent: MetricoolPost[] = []
  const older: MetricoolPost[] = []
  for (const post of published) {
    if (viennaDateKey(post.dateTime) >= start) recent.push(post)
    else older.push(post)
  }
  // Ohne jungen Zeitraum wäre der erste Tipp sonst wirkungslos.
  if (recent.length === 0 && older.length > 0) return { recent: older, older: [] }
  return { recent, older }
}

/**
 * Listenplan: Standard zeigt Aktuelles zuerst.
 * Umgekehrt bleibt der aktuelle Tag oben, Späteres liegt darüber, Früheres darunter.
 */
export function buildCalendarListPlan(
  posts: MetricoolPost[],
  now: Date = new Date(),
  sort: ListSortMode = 'aktuell',
  month: string = viennaMonthKey(now),
): CalendarListPlan {
  const upcoming = upcomingPosts(posts, now)
  const published = posts.filter((post) => isPublishedPost(post, now))
  const shortWindow = month === viennaMonthKey(now)
  const { recent, older } = splitPublishedByRecentWindow(published, now, shortWindow)
  const upcomingDays = groupPostsByViennaDay(upcoming, false)

  if (sort === 'aktuell') {
    return {
      sort,
      leadDays: upcomingDays.slice(0, 1),
      followDays: upcomingDays.slice(1),
      aboveRecentDays: groupPostsByViennaDay(recent, false),
      aboveOlderDays: groupPostsByViennaDay(older, false),
      belowRecentDays: [],
      belowOlderDays: [],
    }
  }

  const laterUpcoming = upcomingDays.slice(1).flatMap((entry) => entry.posts)
  return {
    sort,
    leadDays: upcomingDays.slice(0, 1),
    followDays: [],
    aboveRecentDays: groupPostsByViennaDay(laterUpcoming, true),
    aboveOlderDays: [],
    belowRecentDays: groupPostsByViennaDay(recent, true),
    belowOlderDays: groupPostsByViennaDay(older, true),
  }
}

export function calendarListPostIds(days: CalendarListDay[]): string[] {
  return days.flatMap((entry) => entry.posts.map((post) => post.id))
}
