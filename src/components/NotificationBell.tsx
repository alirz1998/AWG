'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BellIcon } from '@/components/icons'
import { formatNotificationTime, type NotificationRecord } from '@/lib/notifications'

type PushState = 'loading' | 'unsupported' | 'ios-install' | 'blocked' | 'unconfigured' | 'off' | 'on'

type ListPayload = {
  schemaReady?: unknown
  notifications?: unknown
  unreadCount?: unknown
}

export default function NotificationBell({ allowTest = true }: { allowTest?: boolean }) {
  const router = useRouter()
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<NotificationRecord[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [schemaReady, setSchemaReady] = useState(true)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  const [pushState, setPushState] = useState<PushState>('loading')
  const [pushBusy, setPushBusy] = useState(false)

  const applyList = useCallback((body: ListPayload | null) => {
    const notifications = Array.isArray(body?.notifications)
      ? body.notifications.filter(isNotificationRecord)
      : []
    setItems(notifications)
    setUnreadCount(
      typeof body?.unreadCount === 'number' ? body.unreadCount : notifications.filter((item) => !item.readAt).length,
    )
    setSchemaReady(body?.schemaReady !== false)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/notifications', { cache: 'no-store' })
      if (!response.ok) return
      applyList((await response.json().catch(() => null)) as ListPayload | null)
    } catch {
      // Die Glocke bleibt still, wenn das Netz kurz fehlt.
    }
  }, [applyList])

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [listResponse, nextPush] = await Promise.all([
          fetch('/api/notifications', { cache: 'no-store' }),
          readPushState(),
        ])
        if (cancelled) return
        if (listResponse.ok) {
          applyList((await listResponse.json().catch(() => null)) as ListPayload | null)
        }
        setPushState(nextPush)
      } catch {
        if (!cancelled) setPushState('unconfigured')
      }
    }

    void load()
    const timer = window.setInterval(() => {
      void load()
    }, 30_000)
    function onFocus() {
      void load()
    }
    function onVisible() {
      if (document.visibilityState === 'visible') void load()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [applyList])

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointer)
    }
  }, [open])

  async function markAllRead() {
    setBusy(true)
    setHint(null)
    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      })
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: unknown } | null
        setHint(typeof body?.error === 'string' ? body.error : 'Konnte nicht als gelesen markiert werden.')
        return
      }
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })))
      setUnreadCount(0)
    } finally {
      setBusy(false)
    }
  }

  async function openItem(item: NotificationRecord) {
    if (!item.readAt) {
      void fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id }),
      })
      setItems((current) =>
        current.map((entry) => (entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry)),
      )
      setUnreadCount((count) => Math.max(0, count - 1))
    }
    setOpen(false)
    if (item.href) router.push(item.href)
  }

  async function sendTest() {
    setBusy(true)
    setHint(null)
    try {
      const response = await fetch('/api/notifications/test', { method: 'POST' })
      const body = (await response.json().catch(() => null)) as { error?: unknown } | null
      if (!response.ok) {
        setHint(typeof body?.error === 'string' ? body.error : 'Die Test-Benachrichtigung hat nicht geklappt.')
        return
      }
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  async function togglePush() {
    setPushBusy(true)
    setHint(null)
    try {
      if (pushState === 'on') {
        await disablePush()
      } else if (pushState === 'off') {
        await enablePush()
      }
      setPushState(await readPushState())
    } catch {
      setHint('Handy-Push konnte nicht geändert werden.')
    } finally {
      setPushBusy(false)
    }
  }

  const badge = unreadCount > 9 ? '9+' : unreadCount > 0 ? String(unreadCount) : null

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:bg-white/5"
        aria-label={badge ? `Benachrichtigungen, ${unreadCount} ungelesen` : 'Benachrichtigungen'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((value) => {
            const next = !value
            if (next) {
              void refresh()
              void readPushState().then(setPushState)
            }
            return next
          })
        }}
      >
        <BellIcon className="h-5 w-5" />
        {badge ? (
          <span className="absolute right-1 top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-medium leading-4 text-[var(--cta-text)]">
            {badge}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-label="Benachrichtigungen schließen"
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setOpen(false)}
          />
          <section
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-label="Benachrichtigungen"
            className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50 max-h-[min(34rem,calc(100dvh-8rem-env(safe-area-inset-top)-env(safe-area-inset-bottom)))] overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--card)] shadow-2xl lg:absolute lg:inset-auto lg:right-0 lg:top-[calc(100%+0.5rem)] lg:bottom-auto lg:w-[24rem] lg:max-h-[32rem]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--hairline)] px-4 py-3">
              <h2 className="text-sm font-medium text-white">Benachrichtigungen</h2>
              <button
                type="button"
                className="text-xs text-[var(--muted)] underline underline-offset-4 hover:text-white disabled:opacity-50"
                onClick={() => void markAllRead()}
                disabled={busy || unreadCount === 0}
              >
                Alle als gelesen markieren
              </button>
            </div>

            <div className="max-h-[18rem] overflow-y-auto lg:max-h-[16rem]">
              {!schemaReady ? (
                <p className="px-4 py-6 text-sm text-[var(--muted)]">Benachrichtigungen sind noch nicht eingerichtet.</p>
              ) : items.length === 0 ? (
                <p className="px-4 py-6 text-sm text-[var(--muted)]">Keine neuen Hinweise.</p>
              ) : (
                <ul>
                  {items.map((item) => (
                    <li key={item.id} className="border-b border-[var(--hairline)] last:border-b-0">
                      <button
                        type="button"
                        className="flex w-full flex-col gap-1 px-4 py-3 text-left transition hover:bg-white/5"
                        onClick={() => void openItem(item)}
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className={`text-sm ${item.readAt ? 'text-white/80' : 'font-medium text-white'}`}>
                            {item.title}
                          </span>
                          {!item.readAt ? <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-white" aria-hidden="true" /> : null}
                        </span>
                        {item.body ? <span className="text-xs leading-relaxed text-[var(--muted)]">{item.body}</span> : null}
                        <span className="text-[11px] text-white/45">{formatNotificationTime(item.createdAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-3 border-t border-[var(--hairline)] px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-white">Handy-Push</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{pushHint(pushState)}</p>
                </div>
                {pushState === 'on' || pushState === 'off' ? (
                  <button
                    type="button"
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
                      pushState === 'on'
                        ? 'bg-[var(--cta)] text-[var(--cta-text)]'
                        : 'border border-[var(--hairline)] text-white'
                    }`}
                    onClick={() => void togglePush()}
                    disabled={pushBusy}
                  >
                    {pushBusy ? 'Bitte warten…' : pushState === 'on' ? 'Aktiv' : 'Aus'}
                  </button>
                ) : (
                  <span className="shrink-0 text-xs text-[var(--muted)]">{pushStatusLabel(pushState)}</span>
                )}
              </div>
              {allowTest ? (
                <button
                  type="button"
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-[var(--hairline)] px-4 text-sm text-white transition hover:bg-white/5 disabled:opacity-50"
                  onClick={() => void sendTest()}
                  disabled={busy}
                >
                  Test-Benachrichtigung senden
                </button>
              ) : null}
              {hint ? <p className="text-xs text-white/70">{hint}</p> : null}
            </div>
          </section>
        </>
      ) : null}
    </div>
  )
}

function isNotificationRecord(value: unknown): value is NotificationRecord {
  if (!value || typeof value !== 'object') return false
  const row = value as NotificationRecord
  return typeof row.id === 'string' && typeof row.title === 'string' && typeof row.createdAt === 'string'
}

function pushHint(state: PushState): string {
  if (state === 'ios-install') return 'Auf dem iPhone zuerst über Teilen → Zum Home-Bildschirm speichern'
  if (state === 'blocked') return 'Im Browser blockiert. Bitte in den Website-Einstellungen erlauben.'
  if (state === 'unsupported') return 'Dieser Browser unterstützt keinen Handy-Push.'
  if (state === 'unconfigured') return 'Handy-Push ist noch nicht konfiguriert.'
  if (state === 'on') return 'Hinweise erscheinen auch bei geschlossener App.'
  if (state === 'off') return 'Optional. Du kannst Push jederzeit wieder ausschalten.'
  return 'Status wird geprüft…'
}

function pushStatusLabel(state: PushState): string {
  if (state === 'blocked') return 'Blockiert'
  if (state === 'unsupported') return 'Nicht unterstützt'
  if (state === 'unconfigured') return 'Nicht bereit'
  if (state === 'ios-install') return 'Home-Bildschirm'
  return '…'
}

async function readPushState(): Promise<PushState> {
  if (typeof window === 'undefined') return 'unsupported'
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return isIos() && !isStandalone() ? 'ios-install' : 'unsupported'
  }
  if (isIos() && !isStandalone()) return 'ios-install'
  if (Notification.permission === 'denied') return 'blocked'

  try {
    const response = await fetch('/api/notifications/push', { cache: 'no-store' })
    const body = (await response.json().catch(() => null)) as { configured?: unknown; publicKey?: unknown } | null
    if (!response.ok || body?.configured !== true || typeof body.publicKey !== 'string' || !body.publicKey) {
      return 'unconfigured'
    }
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
    const subscription = await registration.pushManager.getSubscription()
    return subscription ? 'on' : 'off'
  } catch {
    return 'unconfigured'
  }
}

async function enablePush() {
  const response = await fetch('/api/notifications/push', { cache: 'no-store' })
  const body = (await response.json().catch(() => null)) as { configured?: unknown; publicKey?: unknown } | null
  if (!response.ok || body?.configured !== true || typeof body.publicKey !== 'string') {
    throw new Error('unconfigured')
  }
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return
  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
  await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(body.publicKey),
  })
  const saved = await fetch('/api/notifications/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscription.toJSON()),
  })
  if (!saved.ok) {
    await subscription.unsubscribe()
    throw new Error('save_failed')
  }
}

async function disablePush() {
  const registration = await navigator.serviceWorker.getRegistration('/')
  const subscription = await registration?.pushManager.getSubscription()
  if (subscription) {
    await fetch('/api/notifications/push', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    })
    await subscription.unsubscribe()
  }
}

function urlBase64ToUint8Array(value: string): BufferSource {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  const output = new Uint8Array(raw.length)
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index)
  return output
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.navigator.standalone === true
  )
}

function isIos() {
  if (/iPad|iPhone|iPod/.test(navigator.userAgent)) return true
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
}
