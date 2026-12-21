export type VapidConfig = {
  publicKey: string
  privateKey: string
  subject: string
}

export type PushSubscriptionKeys = {
  endpoint: string
  p256dh: string
  auth: string
}

export type PushPayload = {
  title: string
  body: string
  href: string
}

export type PushSendResult = {
  sent: number
  expiredEndpoints: string[]
  skipped: boolean
}

type EnvMap = Record<string, string | undefined>

export function vapidConfig(env: EnvMap = process.env): VapidConfig | null {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? ''
  const privateKey = env.VAPID_PRIVATE_KEY?.trim() ?? ''
  const subject = env.VAPID_SUBJECT?.trim() ?? ''
  if (!publicKey || !privateKey || !subject) return null
  return { publicKey, privateKey, subject }
}

export function vapidPublicKey(env: EnvMap = process.env): string | null {
  return vapidConfig(env)?.publicKey ?? env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? null
}

export function isExpiredPushStatus(statusCode: unknown): boolean {
  return statusCode === 404 || statusCode === 410
}

export function pushErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null
  const status = (error as { statusCode?: unknown }).statusCode
  return typeof status === 'number' ? status : null
}

export async function sendWebPushToSubscriptions(
  subscriptions: PushSubscriptionKeys[],
  payload: PushPayload,
  options?: {
    env?: EnvMap
    send?: (
      subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
      body: string,
    ) => Promise<unknown>
  },
): Promise<PushSendResult> {
  const config = vapidConfig(options?.env ?? process.env)
  if (!config || subscriptions.length === 0) {
    return { sent: 0, expiredEndpoints: [], skipped: !config }
  }

  const send =
    options?.send ??
    (async (subscription, body) => {
      const webpush = (await import('web-push')).default
      webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey)
      return webpush.sendNotification(subscription, body, { TTL: 60 * 60 })
    })

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    href: payload.href,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
  })

  let sent = 0
  const expiredEndpoints: string[] = []
  for (const subscription of subscriptions) {
    try {
      await send(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        body,
      )
      sent += 1
    } catch (error) {
      if (isExpiredPushStatus(pushErrorStatus(error))) {
        expiredEndpoints.push(subscription.endpoint)
      }
    }
  }
  return { sent, expiredEndpoints, skipped: false }
}
