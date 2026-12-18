import {
  NETWORK_ORDER,
  isVideoUrl,
  networkMeta,
  postFallsInDateRange,
  shiftDateKey,
  viennaMondayKey,
  type MetricoolPost,
  type MetricoolPostStatus,
} from '@/lib/metricool-model'
import type { CalendarAnsicht } from '@/lib/content-kalender-types'

export type PostFormatId = 'post' | 'reel' | 'story' | 'karussell' | 'video'

export type PostFormat = {
  id: PostFormatId
  label: string
}

const STATUS_ORDER: MetricoolPostStatus[] = ['Entwurf', 'Zur Freigabe', 'Geplant']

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

export function statusesIn(posts: MetricoolPost[]): MetricoolPostStatus[] {
  const present = new Set(posts.map((post) => post.status))
  return STATUS_ORDER.filter((status) => present.has(status))
}

export function filterPosts(
  posts: MetricoolPost[],
  channel: string,
  status: MetricoolPostStatus | 'alle',
): MetricoolPost[] {
  return posts.filter((post) => {
    if (channel !== 'alle' && !post.networks.includes(channel)) return false
    if (status !== 'alle' && post.status !== status) return false
    return true
  })
}

export function weekMetricLabel(posts: MetricoolPost[], ansicht: CalendarAnsicht, week: string | null, month: string): string {
  if (ansicht === 'woche') {
    const monday = week ?? viennaMondayKey()
    const current = monday === viennaMondayKey()
    return countLabel(posts.length, current ? 'diese Woche' : 'in dieser Woche')
  }

  const monday = viennaMondayKey()
  const end = shiftDateKey(monday, 6)
  const weekTouchesMonth = monday.slice(0, 7) === month || end.slice(0, 7) === month
  if (weekTouchesMonth) {
    const count = posts.filter((post) => postFallsInDateRange(post, monday, end)).length
    return countLabel(count, 'diese Woche')
  }
  return countLabel(posts.length, 'in diesem Monat')
}

export function channelLabel(network: string): string {
  return networkMeta(network).label
}

function countLabel(count: number, period: string): string {
  const noun = count === 1 ? 'Beitrag' : 'Beiträge'
  return `${count} ${noun} ${period}`
}
