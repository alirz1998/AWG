// Serverseitiger Metricool-Client.
// METRICOOL_API_TOKEN und METRICOOL_USER_ID bleiben auf dem Server
// (niemals NEXT_PUBLIC_*, niemals an den Browser).
//
// Standard Use laut Metricool-AGB: höchstens 500 API-Calls pro Monat und Brand.
// Deshalb zwei Schichten:
//   1. fetch(..., { next: { revalidate: 600, tags } }) – Data Cache, 10 Minuten, pro URL
//   2. prozesslokaler Speicher mit demselben TTL, damit auch next dev und warme
//      Instanzen Wiederholungen nicht erneut auslösen
// Ein manueller Refresh verwirft den Eintrag höchstens einmal pro Minute und
// höchstens 24-mal pro Tag und Brand. Zusätzlich stoppt eine Tagesbremse
// Ausreißer (viele verschiedene Monate), ohne normale Wiederholungen zu treffen.

import { revalidateTag } from 'next/cache'
import { metricoolBrandFetchAllowed } from '@/lib/metricool-client-brands'
import { rateLimit } from '@/lib/rate-limit'
import {
  applyPublicationClockToAll,
  isBlogId,
  normalizeMetricoolBrands,
  normalizeMetricoolPosts,
  viennaDateKey,
  type MetricoolBrand,
  type MetricoolPost,
} from '@/lib/metricool-model'

const REVALIDATE_SECONDS = 600
const MEMORY_TTL_MS = REVALIDATE_SECONDS * 1000
const STALE_TTL_MS = 24 * 60 * 60 * 1000
const DAILY_NETWORK_BUDGET = 80
const TIMEOUT_MS = 10_000

export type MetricoolBrandsResult =
  | { configured: false }
  | {
      configured: true
      brands: MetricoolBrand[]
      fromCache: boolean
      refreshLimited: boolean
      quotaLimited: boolean
      error?: string
    }

export type MetricoolPostsResult =
  | { configured: false }
  | {
      configured: true
      posts: MetricoolPost[]
      fromCache: boolean
      refreshLimited: boolean
      quotaLimited: boolean
      error?: string
    }

type MemoryEntry<T> = { storedAt: number; value: T }

const memory = new Map<string, MemoryEntry<unknown>>()
const budgets = new Map<string, number>()

class MetricoolRequestError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MetricoolRequestError'
  }
}

if (typeof window !== 'undefined') {
  throw new Error('src/lib/metricool.ts darf nur auf dem Server verwendet werden.')
}

export function metricoolConfigured(): boolean {
  return metricoolConfig() !== null
}

export async function listMetricoolBrands(options?: { refresh?: boolean }): Promise<MetricoolBrandsResult> {
  const config = metricoolConfig()
  if (!config) return { configured: false }

  const tag = cacheTag(['metricool-brands', config.userId])
  const url = metricoolUrl('/api/admin/simpleProfiles', { userId: config.userId })
  const loaded = await loadCached({
    memoryKey: `brands:${config.userId}`,
    budgetScope: `brands:${config.userId}`,
    refreshScope: `brands:${config.userId}`,
    tag,
    refresh: options?.refresh === true,
    fetchValue: async () => {
      const { body, cacheHit } = await metricoolFetch(url, tag)
      return { value: normalizeMetricoolBrands(body), cacheHit }
    },
  })

  if (!loaded.ok) {
    return {
      configured: true,
      brands: loaded.stale ?? [],
      fromCache: loaded.stale !== undefined,
      refreshLimited: loaded.refreshLimited,
      quotaLimited: loaded.quotaLimited,
      error: loaded.stale ? `${loaded.error} Angezeigt wird der letzte gespeicherte Stand.` : loaded.error,
    }
  }

  return {
    configured: true,
    brands: loaded.value,
    fromCache: loaded.fromCache,
    refreshLimited: loaded.refreshLimited,
    quotaLimited: false,
  }
}

export async function getMetricoolScheduledPosts(
  blogId: string,
  startIso: string,
  endIso: string,
  options?: { refresh?: boolean },
): Promise<MetricoolPostsResult> {
  const config = metricoolConfig()
  if (!config) return { configured: false }
  if (!isBlogId(blogId)) {
    return {
      configured: true,
      posts: [],
      fromCache: false,
      refreshLimited: false,
      quotaLimited: false,
      error: 'invalid_blog_id',
    }
  }
  if (!metricoolBrandFetchAllowed(blogId)) {
    return {
      configured: true,
      posts: [],
      fromCache: false,
      refreshLimited: false,
      quotaLimited: false,
      error: 'client_brands_disabled',
    }
  }

  const tag = cacheTag(['metricool-posts', blogId, startIso, endIso])
  const url = metricoolUrl('/api/v2/scheduler/posts', {
    blogId,
    userId: config.userId,
    start: startIso,
    end: endIso,
  })
  const loaded = await loadCached({
    memoryKey: `posts:${blogId}:${startIso}:${endIso}`,
    budgetScope: `posts:${blogId}`,
    refreshScope: `posts:${blogId}`,
    tag,
    refresh: options?.refresh === true,
    fetchValue: async () => {
      const { body, cacheHit } = await metricoolFetch(url, tag)
      return { value: normalizeMetricoolPosts(body), cacheHit }
    },
  })

  if (!loaded.ok) {
    return {
      configured: true,
      posts: applyPublicationClockToAll(loaded.stale ?? []),
      fromCache: loaded.stale !== undefined,
      refreshLimited: loaded.refreshLimited,
      quotaLimited: loaded.quotaLimited,
      error: loaded.stale ? `${loaded.error} Angezeigt wird der letzte gespeicherte Stand.` : loaded.error,
    }
  }

  return {
    configured: true,
    posts: applyPublicationClockToAll(loaded.value),
    fromCache: loaded.fromCache,
    refreshLimited: loaded.refreshLimited,
    quotaLimited: false,
  }
}

type LoadOk<T> = { ok: true; value: T; fromCache: boolean; refreshLimited: boolean }
type LoadErr<T> = {
  ok: false
  error: string
  stale?: T
  refreshLimited: boolean
  quotaLimited: boolean
}

async function loadCached<T>(input: {
  memoryKey: string
  budgetScope: string
  refreshScope: string
  tag: string
  refresh: boolean
  fetchValue: () => Promise<{ value: T; cacheHit: boolean }>
}): Promise<LoadOk<T> | LoadErr<T>> {
  let refreshLimited = false
  let bypass = false
  if (input.refresh) {
    if (!allowRefresh(input.refreshScope)) refreshLimited = true
    else bypass = true
  }

  if (!bypass) {
    const fresh = readMemory<T>(input.memoryKey, false)
    if (fresh) {
      return { ok: true, value: fresh.value, fromCache: true, refreshLimited }
    }
  }

  if (!takeBudget(input.budgetScope)) {
    const stale = readMemory<T>(input.memoryKey, true)
    return {
      ok: false,
      error: stale
        ? 'Das heutige Abrufkontingent für Metricool ist erreicht.'
        : 'Das heutige Abrufkontingent für Metricool ist erreicht. Bitte morgen wieder versuchen.',
      stale: stale?.value,
      refreshLimited,
      quotaLimited: true,
    }
  }

  if (bypass) {
    try {
      revalidateTag(input.tag, { expire: 0 })
    } catch (error) {
      console.error('[metricool] Cache konnte nicht verworfen werden', errorName(error))
    }
  }

  try {
    const { value, cacheHit } = await input.fetchValue()
    if (cacheHit) refundBudget(input.budgetScope)
    writeMemory(input.memoryKey, value)
    return {
      ok: true,
      value,
      fromCache: cacheHit,
      refreshLimited: bypass ? false : refreshLimited,
    }
  } catch (error) {
    const stale = readMemory<T>(input.memoryKey, true)
    const message =
      error instanceof MetricoolRequestError
        ? error.message
        : 'Metricool ist gerade nicht erreichbar. Bitte versuch es in ein paar Minuten noch einmal.'
    console.error('[metricool] Abruf fehlgeschlagen', errorName(error))
    return {
      ok: false,
      error: message,
      stale: stale?.value,
      refreshLimited,
      quotaLimited: false,
    }
  }
}

function metricoolConfig(): { token: string; userId: string } | null {
  const token = process.env.METRICOOL_API_TOKEN?.trim() ?? ''
  const userId = process.env.METRICOOL_USER_ID?.trim() ?? ''
  if (!token || !userId) return null
  return { token, userId }
}

function metricoolUrl(path: string, params: Record<string, string>): string {
  const url = new URL(path, 'https://app.metricool.com')
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  return url.toString()
}

async function metricoolFetch(url: string, tag: string): Promise<{ body: unknown; cacheHit: boolean }> {
  const config = metricoolConfig()
  if (!config) throw new MetricoolRequestError('Metricool ist nicht konfiguriert.')

  let response: Response
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Mc-Auth': config.token,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: REVALIDATE_SECONDS, tags: [tag] },
    })
  } catch {
    throw new MetricoolRequestError(
      'Metricool ist gerade nicht erreichbar. Bitte versuch es in ein paar Minuten noch einmal.',
    )
  }

  if (!response.ok) {
    console.error('[metricool] HTTP-Status', response.status)
    if (response.status === 401 || response.status === 403) {
      throw new MetricoolRequestError('Die Verbindung zu Metricool wurde abgelehnt.')
    }
    throw new MetricoolRequestError(
      'Metricool ist gerade nicht erreichbar. Bitte versuch es in ein paar Minuten noch einmal.',
    )
  }

  try {
    return { body: await response.json(), cacheHit: isCacheHit(response) }
  } catch {
    throw new MetricoolRequestError('Die Antwort von Metricool konnte nicht gelesen werden.')
  }
}

function isCacheHit(response: Response): boolean {
  const header = `${response.headers.get('x-nextjs-cache') ?? ''} ${response.headers.get('x-vercel-cache') ?? ''}`.toUpperCase()
  return header.includes('HIT') || header.includes('STALE')
}

function allowRefresh(scope: string): boolean {
  const burst = rateLimit(`metricool-refresh:${scope}`, 1, 60_000)
  if (!burst.ok) return false
  const day = rateLimit(`metricool-refresh-day:${scope}:${viennaDayStamp()}`, 24, 24 * 60 * 60 * 1000)
  return day.ok
}

function budgetKey(scope: string): string {
  return `${scope}:${viennaDayStamp()}`
}

function takeBudget(scope: string): boolean {
  const key = budgetKey(scope)
  const used = budgets.get(key) ?? 0
  if (used >= DAILY_NETWORK_BUDGET) return false
  budgets.set(key, used + 1)
  if (budgets.size > 500) {
    const today = viennaDayStamp()
    for (const stored of budgets.keys()) {
      if (!stored.endsWith(today)) budgets.delete(stored)
    }
  }
  return true
}

function refundBudget(scope: string) {
  const key = budgetKey(scope)
  const used = budgets.get(key) ?? 0
  if (used <= 1) budgets.delete(key)
  else budgets.set(key, used - 1)
}

function readMemory<T>(key: string, allowStale: boolean): { value: T; fresh: boolean } | null {
  const entry = memory.get(key) as MemoryEntry<T> | undefined
  if (!entry) return null
  const age = Date.now() - entry.storedAt
  if (age <= MEMORY_TTL_MS) return { value: entry.value, fresh: true }
  if (allowStale && age <= STALE_TTL_MS) return { value: entry.value, fresh: false }
  if (age > STALE_TTL_MS) memory.delete(key)
  return null
}

function writeMemory<T>(key: string, value: T) {
  memory.set(key, { storedAt: Date.now(), value })
  if (memory.size <= 200) return
  const now = Date.now()
  for (const [storedKey, entry] of memory) {
    if (now - entry.storedAt > MEMORY_TTL_MS) memory.delete(storedKey)
  }
}

function cacheTag(parts: string[]): string {
  return parts
    .join('-')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 240)
}

function viennaDayStamp(): string {
  return viennaDateKey(new Date().toISOString())
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'Error'
}
