import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import { lookup as lookupAll } from 'node:dns/promises'
import { buildWebsiteCheck, type WebsiteCheck } from '@/lib/website-check'

const TOTAL_MS = 6000
const MAX_REDIRECTS = 3
const MAX_BYTES = 512 * 1024

type Address = { address: string; family: 4 | 6 }

// Öffentliche Website, die der Besucher selbst angibt. Private Netze,
// Localhost und Umleitungen dorthin werden nicht abgerufen.
export async function runWebsiteCheck(rawUrl: string): Promise<WebsiteCheck> {
  const started = Date.now()
  const deadline = started + TOTAL_MS
  let currentRequest: http.ClientRequest | null = null
  const timeout = new Promise<WebsiteCheck>((resolve) => {
    setTimeout(() => {
      currentRequest?.destroy()
      resolve(failedCheck(rawUrl, started))
    }, TOTAL_MS + 250)
  })

  const attempt = (async () => {
    try {
      let current = parsePublicUrl(rawUrl)
      if (!current) return failedCheck(rawUrl, started)
      let redirects = 0
      while (redirects <= MAX_REDIRECTS) {
        if (Date.now() >= deadline) return failedCheck(current.toString(), started)
        const addresses = await vettedAddresses(current.hostname)
        const response = await requestOnce(current, addresses, deadline, (req) => {
          currentRequest = req
        })
        const location = response.status >= 300 && response.status < 400 ? response.location : null
        if (location && redirects < MAX_REDIRECTS) {
          const next = parsePublicUrl(new URL(location, current).toString())
          if (!next) return failedCheck(current.toString(), started)
          current = next
          redirects += 1
          continue
        }
        return buildWebsiteCheck({
          url: current.toString(),
          reachable: true,
          https: current.protocol === 'https:',
          statusCode: response.status,
          responseTimeMs: response.ms,
          html: looksLikeHtml(response.contentType, response.body) ? response.body : null,
          checkedAt: new Date().toISOString(),
        })
      }
      return failedCheck(current.toString(), started)
    } catch {
      return failedCheck(rawUrl, started)
    }
  })()

  return Promise.race([attempt, timeout])
}

function failedCheck(url: string, started: number): WebsiteCheck {
  return buildWebsiteCheck({
    url,
    reachable: false,
    https: false,
    statusCode: null,
    responseTimeMs: Math.max(0, Date.now() - started),
    html: null,
    checkedAt: new Date().toISOString(),
  })
}

function parsePublicUrl(value: string): URL | null {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.username || url.password) return null
  const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80
  if (port !== 80 && port !== 443) return null
  if (!hostnameAllowed(url.hostname)) return null
  url.hash = ''
  return url
}

function hostnameAllowed(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '')
  if (!host) return false
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return false
  if (net.isIP(host)) return isPublicAddress(host)
  if (!host.includes('.')) return false
  return host.length <= 253
}

async function vettedAddresses(hostname: string): Promise<Address[]> {
  if (net.isIP(hostname)) {
    if (!isPublicAddress(hostname)) throw new Error('blocked')
    return [{ address: hostname, family: net.isIP(hostname) as 4 | 6 }]
  }
  const records = await lookupAll(hostname, { all: true, verbatim: true })
  if (records.length === 0) throw new Error('dns')
  if (records.some((record) => !isPublicAddress(record.address))) throw new Error('blocked')
  return records.map((record) => ({ address: record.address, family: record.family === 6 ? 6 : 4 }))
}

export function isPublicAddress(address: string): boolean {
  if (net.isIP(address) === 4) return isPublicV4(address)
  if (net.isIP(address) === 6) return isPublicV6(address)
  return false
}

function isPublicV4(address: string): boolean {
  const ip = ipv4ToInt(address)
  if (ip == null) return false
  const blocked: [string, number][] = [
    ['0.0.0.0', 8],
    ['10.0.0.0', 8],
    ['100.64.0.0', 10],
    ['127.0.0.0', 8],
    ['169.254.0.0', 16],
    ['172.16.0.0', 12],
    ['192.0.0.0', 24],
    ['192.0.2.0', 24],
    ['192.168.0.0', 16],
    ['198.18.0.0', 15],
    ['198.51.100.0', 24],
    ['203.0.113.0', 24],
    ['224.0.0.0', 4],
    ['240.0.0.0', 4],
  ]
  return !blocked.some(([base, bits]) => inCidr(ip, base, bits))
}

function ipv4ToInt(address: string): number | null {
  const parts = address.split('.')
  if (parts.length !== 4) return null
  let value = 0
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const num = Number(part)
    if (num > 255) return null
    value = value * 256 + num
  }
  return value >>> 0
}

function inCidr(ip: number, base: string, bits: number): boolean {
  const start = ipv4ToInt(base)
  if (start == null) return false
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0
  return (ip & mask) === (start & mask)
}

function isPublicV6(address: string): boolean {
  const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return isPublicV4(mapped[1])
  const groups = expandIPv6(address)
  if (!groups) return false
  if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
    const v4 = `${groups[6] >> 8}.${groups[6] & 255}.${groups[7] >> 8}.${groups[7] & 255}`
    return isPublicV4(v4)
  }
  const [g0, g1] = groups
  if (groups.every((group) => group === 0)) return false
  if (groups.slice(0, 7).every((group) => group === 0) && groups[7] === 1) return false
  if ((g0 & 0xfe00) === 0xfc00) return false
  if ((g0 & 0xffc0) === 0xfe80) return false
  if ((g0 & 0xff00) === 0xff00) return false
  if (g0 === 0x2001 && g1 === 0x0db8) return false
  if (g0 === 0x64 && g1 === 0xff9b) return false
  return (g0 & 0xe000) === 0x2000
}

function expandIPv6(address: string): number[] | null {
  const lower = address.toLowerCase().split('%')[0]
  if (lower.includes('.')) return null
  const halves = lower.split('::')
  if (halves.length > 2) return null
  const left = halves[0] ? halves[0].split(':').filter(Boolean) : []
  const right = halves.length === 2 && halves[1] ? halves[1].split(':').filter(Boolean) : []
  const missing = 8 - left.length - right.length
  if (missing < 0) return null
  const groups = halves.length === 1 ? left : [...left, ...Array(missing).fill('0'), ...right]
  if (groups.length !== 8) return null
  const nums = groups.map((group) => (/^[0-9a-f]{1,4}$/.test(group) ? parseInt(group, 16) : NaN))
  if (nums.some((num) => Number.isNaN(num))) return null
  return nums
}

type Hop = { status: number; location: string | null; contentType: string; body: string; ms: number }

function requestOnce(target: URL, addresses: Address[], deadline: number, onRequest: (req: http.ClientRequest) => void): Promise<Hop> {
  const lib = target.protocol === 'https:' ? https : http
  const remain = Math.max(500, deadline - Date.now())
  const started = Date.now()
  return new Promise((resolve, reject) => {
    let settled = false
    const req = lib.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || (target.protocol === 'https:' ? 443 : 80),
        path: `${target.pathname || '/'}${target.search}`,
        method: 'GET',
        servername: target.hostname,
        rejectUnauthorized: true,
        timeout: remain,
        headers: {
          'User-Agent': 'AWG-Website-Check/1.0 (+https://awgit.at)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
          'Accept-Language': 'de',
        },
        lookup: pinnedLookup(addresses) as unknown as https.RequestOptions['lookup'],
      },
      (res) => {
        const ms = Date.now() - started
        const chunks: Buffer[] = []
        let size = 0
        res.on('data', (chunk: Buffer) => {
          if (size >= MAX_BYTES) {
            res.destroy()
            return
          }
          const room = MAX_BYTES - size
          chunks.push(chunk.length > room ? chunk.subarray(0, room) : chunk)
          size += chunk.length
          if (size >= MAX_BYTES) res.destroy()
        })
        const finish = () => {
          if (settled) return
          settled = true
          const location = typeof res.headers.location === 'string' ? res.headers.location : null
          const contentType = typeof res.headers['content-type'] === 'string' ? res.headers['content-type'] : ''
          resolve({
            status: res.statusCode ?? 0,
            location,
            contentType,
            body: Buffer.concat(chunks).toString('utf8'),
            ms,
          })
        }
        res.on('end', finish)
        res.on('error', finish)
      }
    )
    onRequest(req)
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', (error) => {
      if (!settled) reject(error)
    })
    req.end()
  })
}

function pinnedLookup(addresses: Address[]) {
  return (_hostname: string, options: dns.LookupOptions | ((error: Error | null, address: string, family: number) => void), callback?: (error: Error | null, address: string, family: number) => void) => {
    const opts = typeof options === 'object' && options ? options : {}
    const cb = (typeof options === 'function' ? options : callback) as
      | ((error: Error | null, address: string | Address[], family?: number) => void)
      | undefined
    if (!cb) return
    if ('all' in opts && opts.all) {
      cb(null, addresses)
      return
    }
    cb(null, addresses[0].address, addresses[0].family)
  }
}

function looksLikeHtml(contentType: string, body: string): boolean {
  if (/text\/html|application\/xhtml\+xml/i.test(contentType)) return true
  if (contentType && !/text\/plain/i.test(contentType)) return false
  return /<html|<title|<h1|<meta/i.test(body.slice(0, 4000))
}
