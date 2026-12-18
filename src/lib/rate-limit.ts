// Leichtes, prozesslokales Limit. Auf mehreren Server-Instanzen zählt jede für sich.
// Reicht gegen Formular-Spam, ersetzt keine verteilte Bremse.

type Bucket = number[]

const buckets = new Map<string, Bucket>()

export function rateLimit(key: string, limit: number, windowMs: number): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now()
  const recent = (buckets.get(key) ?? []).filter((timestamp) => now - timestamp < windowMs)
  if (recent.length >= limit) {
    buckets.set(key, recent)
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000))
    return { ok: false, retryAfterSec }
  }
  recent.push(now)
  buckets.set(key, recent)
  if (buckets.size > 5000) {
    for (const [bucketKey, timestamps] of buckets) {
      if (timestamps.every((timestamp) => now - timestamp >= windowMs)) buckets.delete(bucketKey)
    }
  }
  return { ok: true }
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first.slice(0, 80)
  }
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp.slice(0, 80)
  return 'unknown'
}
