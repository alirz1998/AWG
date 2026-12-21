// Reine Typen und Normalisierung für Metricool-Antworten.
// Kein Token, kein fetch: diese Datei darf auch im Browser liegen.

export const NETWORK_ORDER = [
  'instagram',
  'tiktok',
  'facebook',
  'linkedin',
  'youtube',
  'gmb',
  'twitter',
  'pinterest',
  'threads',
  'bluesky',
] as const

export type KnownNetwork = (typeof NETWORK_ORDER)[number]

export type MetricoolPostStatus = 'Geplant' | 'Entwurf' | 'Zur Freigabe' | 'Veröffentlicht'

export type MetricoolProvider = {
  network: string
  postType: string | null
}

export type MetricoolPost = {
  id: string
  uuid: string | null
  dateTime: string
  timezone: string
  text: string
  providers: MetricoolProvider[]
  networks: string[]
  media: string[]
  draft: boolean
  status: MetricoolPostStatus
  tags: string[]
  /** true = automatisch, false = manuell, null = Metricool führt das Feld nicht. */
  autoPublish: boolean | null
  /** true, sobald ein Kanal KI meldet; false bei explizitem false; sonst null. */
  isAiGenerated: boolean | null
  /** true bei ERROR, FAILED oder PUBLISHING: trotz vergangener Uhrzeit nicht als live werten. */
  publicationBlocked: boolean
}

export type PublicationClockPost = Pick<
  MetricoolPost,
  'status' | 'draft' | 'dateTime' | 'publicationBlocked'
>

/**
 * Live, wenn Metricool den Beitrag als veröffentlicht meldet oder die geplante
 * Uhrzeit schon vorbei ist. Entwürfe, Freigaben und Fehler bleiben draußen.
 */
export function isPublishedPost(post: PublicationClockPost, now: Date = new Date()): boolean {
  if (post.draft) return false
  if (post.status === 'Entwurf' || post.status === 'Zur Freigabe') return false
  if (post.status === 'Veröffentlicht') return true
  if (post.publicationBlocked) return false
  const when = Date.parse(post.dateTime)
  return !Number.isNaN(when) && when <= now.getTime()
}

/** Setzt den Status auf Veröffentlicht, sobald die Uhrzeit-Regel greift. */
export function applyPublicationClock(post: MetricoolPost, now: Date = new Date()): MetricoolPost {
  if (!isPublishedPost(post, now) || post.status === 'Veröffentlicht') return post
  return { ...post, status: 'Veröffentlicht' }
}

export function applyPublicationClockToAll(posts: MetricoolPost[], now: Date = new Date()): MetricoolPost[] {
  return posts.map((post) => applyPublicationClock(post, now))
}

/** Stabiler Schlüssel für die Kundenfreigabe: Metricool-uuid, sonst die Post-ID. */
export function postApprovalKey(post: { uuid: string | null; id: string }): string {
  const uuid = post.uuid?.trim()
  if (uuid) return uuid
  return String(post.id)
}

export type MetricoolBrand = {
  blogId: string
  name: string
  picture: string | null
  networks: string[]
}

export type MonthCell = {
  date: string
  inMonth: boolean
}

const NETWORK_META: Record<string, { label: string; short: string; dot: string }> = {
  instagram: { label: 'Instagram', short: 'IG', dot: 'bg-white/70' },
  tiktok: { label: 'TikTok', short: 'TT', dot: 'bg-white/70' },
  facebook: { label: 'Facebook', short: 'FB', dot: 'bg-white/70' },
  linkedin: { label: 'LinkedIn', short: 'IN', dot: 'bg-white/70' },
  youtube: { label: 'YouTube', short: 'YT', dot: 'bg-white/70' },
  gmb: { label: 'Google', short: 'G', dot: 'bg-white/70' },
  twitter: { label: 'X', short: 'X', dot: 'bg-white/70' },
  pinterest: { label: 'Pinterest', short: 'PIN', dot: 'bg-white/70' },
  threads: { label: 'Threads', short: 'TH', dot: 'bg-white/70' },
  bluesky: { label: 'Bluesky', short: 'BS', dot: 'bg-white/70' },
}

const NETWORK_ALIASES: Record<string, string> = {
  ig: 'instagram',
  insta: 'instagram',
  fb: 'facebook',
  x: 'twitter',
  twitter: 'twitter',
  yt: 'youtube',
  google: 'gmb',
  googlebusiness: 'gmb',
  googlebusinessprofile: 'gmb',
  gmb: 'gmb',
  linkedin: 'linkedin',
}

const DATA_KEYS: Record<string, string> = {
  instagram: 'instagramData',
  facebook: 'facebookData',
  youtube: 'youtubeData',
  linkedin: 'linkedinData',
  tiktok: 'tiktokData',
  gmb: 'gmbData',
  twitter: 'twitterData',
  pinterest: 'pinterestData',
  threads: 'threadsData',
  bluesky: 'blueskyData',
}

const BRAND_NETWORK_FIELDS: Record<string, string> = {
  instagram: 'instagram',
  facebook: 'facebook',
  twitter: 'twitter',
  linkedin: 'linkedin',
  linkedIn: 'linkedin',
  youtube: 'youtube',
  tiktok: 'tiktok',
  pinterest: 'pinterest',
  gmb: 'gmb',
  googleBusiness: 'gmb',
  bluesky: 'bluesky',
  threads: 'threads',
}

const LIST_KEYS = ['data', 'posts', 'items', 'result', 'profiles', 'brands', 'content', 'results']
const VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i
const BLOG_ID = /^[A-Za-z0-9]{1,64}$/
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

export function isBlogId(value: string): boolean {
  return BLOG_ID.test(value)
}

export function isValidMonth(value: string): boolean {
  return MONTH.test(value)
}

export function networkMeta(network: string): { label: string; short: string; dot: string } {
  return (
    NETWORK_META[network] ?? {
      label: network,
      short: network.slice(0, 3).toUpperCase(),
      dot: 'bg-white/70',
    }
  )
}

export function providerText(provider: MetricoolProvider, style: 'short' | 'full'): string {
  const meta = networkMeta(provider.network)
  const name = style === 'short' ? meta.short : meta.label
  if (!provider.postType || provider.postType === 'Beitrag') return name
  return `${name} ${provider.postType}`
}

export function isVideoUrl(url: string): boolean {
  return VIDEO_EXT.test(url)
}

export function previewImage(media: string[]): string | null {
  return media.find((url) => !isVideoUrl(url)) ?? null
}

export function viennaDateKey(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const map = partMap(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Vienna',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date),
  )
  return `${map.year}-${map.month}-${map.day}`
}

export function viennaMonthKey(now = new Date()): string {
  return viennaDateKey(now.toISOString()).slice(0, 7)
}

export function viennaTodayKey(now = new Date()): string {
  return viennaDateKey(now.toISOString())
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, monthNumber - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

export function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Intl.DateTimeFormat('de-AT', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)))
}

export function formatViennaTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('de-AT', {
    timeZone: 'Europe/Vienna',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatCalendarDay(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Intl.DateTimeFormat('de-AT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

export function monthBounds(month: string): { start: string; end: string } {
  const [year, monthNumber] = month.split('-').map(Number)
  const start = new Date(Date.UTC(year, monthNumber - 1, 1 - 3))
  const end = new Date(Date.UTC(year, monthNumber, 3, 23, 59, 59))
  return { start: formatUtcStamp(start), end: formatUtcStamp(end) }
}

export function postFallsInMonth(post: MetricoolPost, month: string): boolean {
  return viennaDateKey(post.dateTime).startsWith(`${month}-`)
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/
const SHORT_MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']

export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  return utcDateKey(new Date(Date.UTC(year, month - 1, day + deltaDays)))
}

export function weekMondayKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  const weekday = date.getUTCDay()
  const delta = weekday === 0 ? -6 : 1 - weekday
  return shiftDateKey(dateKey, delta)
}

export function viennaMondayKey(now = new Date()): string {
  return weekMondayKey(viennaTodayKey(now))
}

export function weekDateKeys(mondayKey: string): string[] {
  return Array.from({ length: 7 }, (_, index) => shiftDateKey(mondayKey, index))
}

export function weekMonthKeys(mondayKey: string): string[] {
  const startMonth = mondayKey.slice(0, 7)
  const endMonth = shiftDateKey(mondayKey, 6).slice(0, 7)
  return startMonth === endMonth ? [startMonth] : [startMonth, endMonth]
}

export function weekForMonth(month: string, now = new Date()): string {
  if (month === viennaMonthKey(now)) return viennaMondayKey(now)
  return weekMondayKey(`${month}-01`)
}

export function formatWeekRange(mondayKey: string): string {
  const endKey = shiftDateKey(mondayKey, 6)
  const start = splitDateKey(mondayKey)
  const end = splitDateKey(endKey)
  if (start.year === end.year && start.month === end.month) {
    return `${start.day}.–${end.day}. ${SHORT_MONTHS[start.month - 1]} ${start.year}`
  }
  return `${start.day}. ${SHORT_MONTHS[start.month - 1]} ${start.year} – ${end.day}. ${SHORT_MONTHS[end.month - 1]} ${end.year}`
}

export function postFallsInDateRange(post: MetricoolPost, startKey: string, endKey: string): boolean {
  const key = viennaDateKey(post.dateTime)
  return key >= startKey && key <= endKey
}

function splitDateKey(dateKey: string): { year: number; month: number; day: number } {
  const [year, month, day] = dateKey.split('-').map(Number)
  return { year, month, day }
}

export function buildMonthGrid(month: string): MonthCell[] {
  const [year, monthNumber] = month.split('-').map(Number)
  const firstWeekday = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay()
  const leading = (firstWeekday + 6) % 7
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const cells: MonthCell[] = []

  for (let index = 0; index < leading; index += 1) {
    const date = new Date(Date.UTC(year, monthNumber - 1, 1 - (leading - index)))
    cells.push({ date: utcDateKey(date), inMonth: false })
  }
  for (let day = 1; day <= days; day += 1) {
    cells.push({ date: `${month}-${String(day).padStart(2, '0')}`, inMonth: true })
  }
  while (cells.length % 7 !== 0) {
    const [y, m, d] = cells[cells.length - 1].date.split('-').map(Number)
    const next = new Date(Date.UTC(y, m - 1, d + 1))
    cells.push({ date: utcDateKey(next), inMonth: false })
  }
  return cells
}

export function normalizeMetricoolPosts(payload: unknown, now: Date = new Date()): MetricoolPost[] {
  const posts: MetricoolPost[] = []
  const seen = new Set<string>()
  extractList(payload).forEach((item, index) => {
    if (!isRecord(item)) return
    const post = normalizePost(item, index, now)
    if (!post) return
    const key = post.uuid ?? post.id
    if (seen.has(key)) return
    seen.add(key)
    posts.push(post)
  })
  posts.sort((a, b) => a.dateTime.localeCompare(b.dateTime) || a.id.localeCompare(b.id))
  return posts.slice(0, 300)
}

export function normalizeMetricoolBrands(payload: unknown): MetricoolBrand[] {
  const brands: MetricoolBrand[] = []
  const seen = new Set<string>()
  for (const item of extractList(payload)) {
    if (!isRecord(item)) continue
    const blogId = readString(item, ['blogId', 'blog_id', 'id'])
    if (!blogId || !isBlogId(blogId) || seen.has(blogId)) continue
    seen.add(blogId)
    brands.push({
      blogId,
      name: readString(item, ['label', 'blogName', 'name', 'title']) ?? `Brand ${blogId}`,
      picture: httpsUrl(item.picture ?? item.logo ?? item.image ?? item.avatar ?? item.profilePicture),
      networks: readBrandNetworks(item),
    })
  }
  brands.sort((a, b) => a.name.localeCompare(b.name, 'de'))
  return brands
}

function normalizePost(raw: Record<string, unknown>, index: number, now: Date): MetricoolPost | null {
  const when = readDate(raw)
  if (!when) return null
  const providers = readProviders(raw)
  const { draft, status } = readStatus(raw)
  const id = readString(raw, ['id']) ?? readString(raw, ['uuid']) ?? `post-${index}`
  return applyPublicationClock(
    {
      id,
      uuid: readString(raw, ['uuid']),
      dateTime: when.iso,
      timezone: when.timezone,
      text: (readString(raw, ['text', 'caption', 'message', 'content', 'description']) ?? '').slice(0, 10000),
      providers,
      networks: [...new Set(providers.map((provider) => provider.network))],
      media: readMedia(raw),
      draft,
      status,
      tags: readTags(raw),
      autoPublish: readAutoPublish(raw),
      isAiGenerated: readAiGenerated(raw),
      publicationBlocked: readPublicationBlocked(raw),
    },
    now,
  )
}

function readDate(raw: Record<string, unknown>): { iso: string; timezone: string } | null {
  const publication = raw.publicationDate ?? raw.publication_date
  if (isRecord(publication)) {
    const zone = zoneOf(publication.timezone ?? raw.timezone)
    const local = readString(publication, ['dateTime', 'date', 'datetime'])
    const iso = local ? wallTimeToUtcIso(local, zone) : null
    if (iso) return { iso, timezone: zone }
  }
  if (typeof publication === 'string') {
    const zone = zoneOf(raw.timezone)
    const iso = wallTimeToUtcIso(publication, zone)
    if (iso) return { iso, timezone: zone }
  }
  const direct = readString(raw, ['dateTime', 'date', 'scheduledAt', 'scheduled_at'])
  if (!direct) return null
  const zone = zoneOf(raw.timezone)
  const iso = wallTimeToUtcIso(direct, zone)
  return iso ? { iso, timezone: zone } : null
}

function readProviders(raw: Record<string, unknown>): MetricoolProvider[] {
  const source = raw.providers ?? raw.networks ?? raw.socialNetworks
  const found: MetricoolProvider[] = []
  if (Array.isArray(source)) {
    for (const item of source) {
      if (typeof item === 'string') {
        const network = normalizeNetwork(item)
        if (network) found.push({ network, postType: readPostType(raw, network) })
      } else if (isRecord(item)) {
        const network = normalizeNetwork(readString(item, ['network', 'provider', 'name']) ?? '')
        if (!network) continue
        const ownType = readString(item, ['type', 'postType', 'publicationType'])
        found.push({
          network,
          postType: ownType ? labelPostType(ownType) : readPostType(raw, network),
        })
      }
    }
  }
  if (found.length === 0) {
    for (const network of NETWORK_ORDER) {
      const value = raw[network]
      if (value === true || (typeof value === 'string' && value.trim())) {
        found.push({ network, postType: readPostType(raw, network) })
      }
    }
  }
  const unique = new Map<string, MetricoolProvider>()
  for (const provider of found) {
    const key = `${provider.network}:${provider.postType ?? ''}`
    if (!unique.has(key)) unique.set(key, provider)
  }
  return [...unique.values()].sort((a, b) => networkRank(a.network) - networkRank(b.network))
}

function readPostType(raw: Record<string, unknown>, network: string): string | null {
  const key = DATA_KEYS[network]
  const data = key ? raw[key] : null
  if (!isRecord(data)) return null
  const type = readString(data, ['type', 'postType'])
  return type ? labelPostType(type) : null
}

function labelPostType(value: string): string {
  const token = value.trim().toUpperCase().replace(/[\s-]+/g, '_')
  const labels: Record<string, string> = {
    POST: 'Beitrag',
    REEL: 'Reel',
    STORY: 'Story',
    TRIAL_REEL: 'Trial Reel',
    SHORT: 'Short',
    VIDEO: 'Video',
    POLL: 'Umfrage',
    PUBLICATION: 'Beitrag',
    PHOTO: 'Foto',
  }
  return labels[token] ?? value.trim()
}

const SCHEDULED_STATUS = /^(PENDING|SCHEDULED|QUEUED|PROGRAMMED|PLANNED|GEPLANT|EINGEPLANT)$/
const PUBLISHED_STATUS = /^(PUBLISHED|SENT|POSTED|LIVE|VEROEFFENTLICHT|VERÖFFENTLICHT)$/
const BLOCKED_PUBLICATION_STATUS = /^(ERROR|FAILED|PUBLISHING)$/
const IN_FLIGHT_STATUS =
  /^(PENDING|SCHEDULED|QUEUED|PROGRAMMED|PLANNED|GEPLANT|EINGEPLANT|PUBLISHING|AWAITING_CONFIRMATION|AWAITING_PUBLICATION|ERROR|FAILED|DRAFT|ENTWURF)$/

function readStatus(raw: Record<string, unknown>): { draft: boolean; status: MetricoolPostStatus } {
  const joined = collectStatusText(raw)
  const tokens = statusTokens(joined)
  const draftFlag = raw.draft === true || raw.draft === 'true' || raw.draft === 1
  const draftText = /draft|entwurf/i.test(joined)
  // Nur echte Freigabe-Signale. Das Wort PENDING allein ist bei Metricool „eingeplant“, nicht „zur Freigabe“.
  const approvalSignal =
    raw.inReview === true ||
    raw.pendingApproval === true ||
    raw.forApproval === true ||
    /pending[_\s-]*approval|in[_\s-]*review|for[_\s-]*approval|needs[_\s-]*approval|freigabe|awaiting[_\s-]*approval/i.test(
      joined,
    )
  const published = tokens.some((token) => PUBLISHED_STATUS.test(token))
  const scheduled = tokens.some((token) => SCHEDULED_STATUS.test(token))
  const inFlight = tokens.some(
    (token) => token === 'PUBLISHING' || token === 'AWAITING_CONFIRMATION' || token === 'AWAITING_PUBLICATION',
  )
  if (postIsFullyPublished(raw) && !draftFlag && !approvalSignal) {
    return { draft: false, status: 'Veröffentlicht' }
  }
  if ((published || scheduled || inFlight) && !draftFlag && !approvalSignal) {
    return { draft: false, status: 'Geplant' }
  }
  const reviewText =
    /approval|review|pending_approval|pending approval|in_review|freigabe|awaiting/i.test(joined) &&
    !/approved|published|rejected/i.test(joined)
  const reviewFlag = draftFlag || approvalSignal || reviewText
  if (reviewFlag) return { draft: draftFlag || draftText, status: 'Zur Freigabe' }
  if (draftText) return { draft: true, status: 'Entwurf' }
  return { draft: false, status: 'Geplant' }
}

function postIsFullyPublished(raw: Record<string, unknown>): boolean {
  const providers = Array.isArray(raw.providers) ? raw.providers.filter(isRecord) : []
  if (providers.some((provider) => providerHasPublicationSignal(provider))) {
    return providers.every((provider) => providerIsPublished(provider))
  }
  return publicationLooksLive(collectTopLevelStatusText(raw))
}

function providerHasPublicationSignal(provider: Record<string, unknown>): boolean {
  return collectProviderStatusText(provider).length > 0
}

function providerIsPublished(provider: Record<string, unknown>): boolean {
  return publicationLooksLive(collectProviderStatusText(provider))
}

function publicationLooksLive(joined: string): boolean {
  const tokens = statusTokens(joined)
  if (tokens.length === 0) return false
  if (tokens.some((token) => IN_FLIGHT_STATUS.test(token))) return false
  return tokens.some((token) => PUBLISHED_STATUS.test(token))
}

function readPublicationBlocked(raw: Record<string, unknown>): boolean {
  return statusTokens(collectStatusText(raw)).some((token) => BLOCKED_PUBLICATION_STATUS.test(token))
}

function collectTopLevelStatusText(raw: Record<string, unknown>): string {
  const chunks: string[] = []
  for (const key of ['status', 'state', 'approvalStatus', 'reviewStatus', 'publicationStatus', 'detailedStatus']) {
    pushStatusChunk(chunks, raw[key], 0)
  }
  return chunks.join(' ')
}

function collectProviderStatusText(provider: Record<string, unknown>): string {
  const chunks: string[] = []
  pushStatusChunk(chunks, provider.status, 0)
  pushStatusChunk(chunks, provider.detailedStatus, 0)
  pushStatusChunk(chunks, provider.state, 0)
  pushStatusChunk(chunks, provider.publicationStatus, 0)
  return chunks.join(' ')
}

function statusTokens(joined: string): string[] {
  return joined
    .toUpperCase()
    .split(/[^A-Z0-9_ÄÖÜ]+/)
    .map((token) => token.replace(/^_+|_+$/g, ''))
    .filter(Boolean)
}

function collectStatusText(raw: Record<string, unknown>): string {
  const chunks: string[] = []
  for (const key of ['status', 'state', 'approvalStatus', 'reviewStatus', 'publicationStatus', 'detailedStatus']) {
    pushStatusChunk(chunks, raw[key], 0)
  }
  const providers = raw.providers
  if (Array.isArray(providers)) {
    for (const item of providers) {
      if (typeof item === 'string') pushStatusChunk(chunks, item, 0)
      else if (isRecord(item)) {
        pushStatusChunk(chunks, item.status, 0)
        pushStatusChunk(chunks, item.detailedStatus, 0)
        pushStatusChunk(chunks, item.state, 0)
      }
    }
  }
  return chunks.join(' ')
}

function pushStatusChunk(chunks: string[], value: unknown, depth: number) {
  if (depth > 2) return
  if (typeof value === 'string' && value.trim()) {
    chunks.push(value.trim())
    return
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    chunks.push(String(value))
    return
  }
  if (!isRecord(value)) return
  for (const key of ['status', 'state', 'name', 'detailedStatus']) pushStatusChunk(chunks, value[key], depth + 1)
}

const AI_FIELDS: Array<[string, string]> = [
  ['instagramData', 'isAiGenerated'],
  ['threadsData', 'isAiGenerated'],
  ['tiktokData', 'isAigc'],
  ['facebookData', 'isAiGenerated'],
]

function readAutoPublish(raw: Record<string, unknown>): boolean | null {
  if ('autoPublish' in raw) {
    const value = readBoolean(raw.autoPublish)
    if (value !== null) return value
  }
  const instagram = raw.instagramData
  if (isRecord(instagram) && 'autoPublish' in instagram) return readBoolean(instagram.autoPublish)
  return null
}

function readAiGenerated(raw: Record<string, unknown>): boolean | null {
  let sawFalse = false
  for (const [group, field] of AI_FIELDS) {
    const data = raw[group]
    if (!isRecord(data) || !(field in data)) continue
    const value = readBoolean(data[field])
    if (value === true) return true
    if (value === false) sawFalse = true
  }
  return sawFalse ? false : null
}

function readBoolean(value: unknown): boolean | null {
  if (value === true || value === 1 || value === '1' || value === 'true') return true
  if (value === false || value === 0 || value === '0' || value === 'false') return false
  return null
}

function readTags(raw: Record<string, unknown>): string[] {
  const source = raw.brandTags ?? raw.tags
  if (!Array.isArray(source)) return []
  const tags: string[] = []
  for (const item of source) {
    if (typeof item === 'string' && item.trim()) tags.push(item.trim())
    else if (isRecord(item)) {
      const name = readString(item, ['name', 'label', 'tag'])
      if (name) tags.push(name)
    }
  }
  return [...new Set(tags)].slice(0, 20)
}

const MEDIA_LIST_KEYS = ['media', 'medias', 'images', 'image', 'pictures', 'files', 'attachments', 'carousel', 'album']
const MEDIA_URL_KEYS = ['url', 'src', 'href', 'mediaUrl']
const MEDIA_FALLBACK_KEYS = ['previewUrl', 'thumbnail', 'thumbnailUrl']

function readMedia(raw: Record<string, unknown>): string[] {
  const urls: string[] = []
  collectMedia(urls, raw)
  for (const group of Object.values(DATA_KEYS)) {
    const data = raw[group]
    if (isRecord(data)) collectMedia(urls, data)
  }
  if (urls.length === 0) {
    for (const key of ['thumbnailUrl', 'videoThumbnailUrl']) pushMedia(urls, raw[key])
  }
  return [...new Set(urls)].slice(0, 12)
}

function collectMedia(urls: string[], source: Record<string, unknown>) {
  for (const key of MEDIA_LIST_KEYS) pushMedia(urls, source[key])
}

function pushMedia(urls: string[], value: unknown, depth = 0) {
  if (depth > 4) return
  const direct = httpsUrl(value)
  if (direct) {
    urls.push(direct)
    return
  }
  if (Array.isArray(value)) {
    for (const item of value) pushMedia(urls, item, depth + 1)
    return
  }
  if (!isRecord(value)) return
  const primary = firstHttps(value, MEDIA_URL_KEYS) ?? firstHttps(value, MEDIA_FALLBACK_KEYS)
  if (primary) urls.push(primary)
  for (const key of ['children', 'media', 'medias', 'images', 'carousel', 'album']) {
    if (key in value) pushMedia(urls, value[key], depth + 1)
  }
}

function firstHttps(source: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const url = httpsUrl(source[key])
    if (url) return url
  }
  return null
}

function readBrandNetworks(raw: Record<string, unknown>): string[] {
  const found = new Set<string>()
  const listed = raw.networks ?? raw.connectedNetworks ?? raw.providers
  if (Array.isArray(listed)) {
    for (const item of listed) {
      const network = normalizeNetwork(
        typeof item === 'string' ? item : isRecord(item) ? (readString(item, ['network', 'name']) ?? '') : '',
      )
      if (network) found.add(network)
    }
  }
  for (const [field, network] of Object.entries(BRAND_NETWORK_FIELDS)) {
    const value = raw[field]
    if (value === true || (typeof value === 'string' && value.trim()) || (typeof value === 'number' && value > 0)) {
      found.add(network)
    }
  }
  return [...found].sort((a, b) => networkRank(a) - networkRank(b))
}

function normalizeNetwork(value: string): string | null {
  const token = value.trim().toLowerCase().replace(/[\s-]+/g, '')
  if (!token) return null
  const aliased = NETWORK_ALIASES[token] ?? token
  if ((NETWORK_ORDER as readonly string[]).includes(aliased)) return aliased
  return /^[a-z0-9_]{2,32}$/.test(aliased) ? aliased : null
}

function networkRank(network: string): number {
  const index = (NETWORK_ORDER as readonly string[]).indexOf(network)
  return index === -1 ? NETWORK_ORDER.length : index
}

export function wallTimeToUtcIso(local: string, timeZone: string): string | null {
  const trimmed = local.trim()
  if (!trimmed) return null
  if (/[zZ]$/.test(trimmed) || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const parsed = new Date(trimmed)
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(trimmed)
  if (!match) {
    const parsed = new Date(trimmed)
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
  }
  const wallAsUtc = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6] ?? '0'),
  )
  const zone = safeZone(timeZone)
  let utc = wallAsUtc - zoneOffsetMs(zone, wallAsUtc)
  utc = wallAsUtc - zoneOffsetMs(zone, utc)
  const date = new Date(utc)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function zoneOf(value: unknown): string {
  if (typeof value === 'string' && value.trim()) return safeZone(value.trim())
  return 'Europe/Vienna'
}

function safeZone(timeZone: string): string {
  try {
    Intl.DateTimeFormat('en-US', { timeZone }).format(new Date())
    return timeZone
  } catch {
    return 'Europe/Vienna'
  }
}

function zoneOffsetMs(timeZone: string, utcMs: number): number {
  const map = partMap(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(new Date(utcMs)),
  )
  let hour = Number(map.hour)
  if (hour === 24) hour = 0
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    hour,
    Number(map.minute),
    Number(map.second),
  )
  return asUtc - utcMs
}

function extractList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  if (!isRecord(payload)) return []
  for (const key of LIST_KEYS) {
    const value = payload[key]
    if (Array.isArray(value)) return value
    if (isRecord(value)) {
      for (const inner of LIST_KEYS) {
        if (Array.isArray(value[inner])) return value[inner]
      }
    }
  }
  return []
}

function readString(source: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  }
  return null
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function partMap(parts: Intl.DateTimeFormatPart[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = part.value
  }
  return map
}

function formatUtcStamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`
}

function utcDateKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}
