'use client'

import { useEffect, useId, useState } from 'react'
import { usePathname } from 'next/navigation'

const DISMISS_KEY = 'awg-pwa-install-dismissed'
const MOBILE_QUERY = '(max-width: 1023px)'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

declare global {
  interface Window {
    __awgDeferredInstall?: BeforeInstallPromptEvent
  }
  interface Navigator {
    standalone?: boolean
  }
}

type Mode = 'pending' | 'hidden' | 'install' | 'guide'

function isInstalled() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    navigator.standalone === true
  )
}

function isMobile() {
  return window.matchMedia(MOBILE_QUERY).matches
}

function isDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

function canShow() {
  return isMobile() && !isInstalled() && !isDismissed()
}

function isIos() {
  if (/iPad|iPhone|iPod/.test(navigator.userAgent)) return true
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
}

function rememberDismissal() {
  try {
    localStorage.setItem(DISMISS_KEY, '1')
  } catch {
    // Private mode can block storage; the banner still closes for this view.
  }
  window.__awgDeferredInstall = undefined
}

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3.5v11" />
      <path d="M8.2 7.2 12 3.5l3.8 3.7" />
      <path d="M6.5 11.5V19a1.5 1.5 0 0 0 1.5 1.5h8A1.5 1.5 0 0 0 17.5 19v-7.5" />
    </svg>
  )
}

function AddHomeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4.5" y="4.5" width="15" height="15" rx="3" />
      <path d="M12 8.5v7M8.5 12h7" />
    </svg>
  )
}

export default function InstallGuide() {
  const titleId = useId()
  const editorial = usePathname() === '/dashboard'
  const [mode, setMode] = useState<Mode>('pending')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let guideTimer = 0

    const reveal = () => {
      if (!canShow()) {
        setMode('hidden')
        return
      }
      setMode(window.__awgDeferredInstall ? 'install' : 'guide')
    }

    const onPrompt = (event: Event) => {
      if (!canShow()) return
      event.preventDefault()
      window.__awgDeferredInstall = event as BeforeInstallPromptEvent
      window.clearTimeout(guideTimer)
      setMode('install')
    }

    const onInstalled = () => {
      rememberDismissal()
      setMode('hidden')
    }

    const onViewport = () => {
      if (!canShow()) {
        setMode('hidden')
        return
      }
      setMode(window.__awgDeferredInstall ? 'install' : 'guide')
    }

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('awg-installprompt', reveal)
    window.addEventListener('appinstalled', onInstalled)

    const queries = [
      window.matchMedia(MOBILE_QUERY),
      window.matchMedia('(display-mode: standalone)'),
      window.matchMedia('(display-mode: fullscreen)'),
    ]
    queries.forEach((query) => query.addEventListener('change', onViewport))

    // Decide after subscribe, not synchronously in the effect. Android often
    // emits beforeinstallprompt just after load; waiting avoids a flash of the
    // manual steps before the native install button is available.
    const waitForPrompt = canShow() && !window.__awgDeferredInstall && !isIos()
    guideTimer = window.setTimeout(reveal, waitForPrompt ? 900 : 0)

    return () => {
      window.clearTimeout(guideTimer)
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('awg-installprompt', reveal)
      window.removeEventListener('appinstalled', onInstalled)
      queries.forEach((query) => query.removeEventListener('change', onViewport))
    }
  }, [])

  async function onInstall() {
    const event = window.__awgDeferredInstall
    if (!event || typeof event.prompt !== 'function') {
      setMode(canShow() ? 'guide' : 'hidden')
      return
    }

    setBusy(true)
    try {
      await event.prompt()
      const choice = await event.userChoice
      window.__awgDeferredInstall = undefined
      if (choice.outcome === 'accepted') {
        rememberDismissal()
        setMode('hidden')
      } else if (canShow()) {
        setMode('guide')
      } else {
        setMode('hidden')
      }
    } catch {
      window.__awgDeferredInstall = undefined
      setMode(canShow() ? 'guide' : 'hidden')
    } finally {
      setBusy(false)
    }
  }

  function onDismiss() {
    rememberDismissal()
    setMode('hidden')
  }

  if (mode !== 'install' && mode !== 'guide') return null

  return (
    <section aria-labelledby={titleId} className="px-3 pt-3 lg:hidden">
      <div
        className={`rounded-2xl p-3 shadow-sm ${
          editorial
            ? 'border border-[var(--awg-hairline)] bg-white text-[var(--awg-dark)]'
            : 'border border-white/10 bg-[var(--surface)]'
        }`}
      >
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-192.png"
            alt=""
            width={40}
            height={40}
            className="mt-0.5 h-10 w-10 shrink-0 rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h2 id={titleId} className="pt-2 text-sm font-medium leading-5">
                {mode === 'install' ? 'AWG installieren' : 'Als App speichern'}
              </h2>
              <button
                type="button"
                onClick={onDismiss}
                className={`inline-flex min-h-11 shrink-0 items-center px-2 text-sm transition ${
                  editorial ? 'text-[var(--awg-muted-strong)] hover:text-[var(--awg-dark)]' : 'text-white/70 hover:text-white'
                }`}
              >
                Später
              </button>
            </div>

            {mode === 'install' ? (
              <>
                <p className={`text-sm ${editorial ? 'text-[var(--awg-muted-strong)]' : 'text-white/75'}`}>
                  Öffnet sich wie eine App, ohne Browser-Leiste.
                </p>
                <button
                  type="button"
                  onClick={onInstall}
                  disabled={busy}
                  className={`mt-2 inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-medium transition active:scale-[0.98] disabled:opacity-60 ${
                    editorial ? 'bg-[var(--awg-dark)] text-white' : 'bg-white text-[#2a2920]'
                  }`}
                >
                  Als App installieren
                </button>
              </>
            ) : (
              <ol className={`mt-1 list-none space-y-1.5 p-0 text-sm ${editorial ? 'text-[var(--awg-muted-strong)]' : 'text-white/85'}`}>
                <li className="flex items-center gap-2">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                      editorial ? 'bg-[var(--awg-canvas-muted)] text-[var(--awg-dark)]' : 'bg-white/10 text-white'
                    }`}
                  >
                    1
                  </span>
                  <ShareIcon />
                  <span>
                    Unten auf <span className={`font-medium ${editorial ? 'text-[var(--awg-dark)]' : 'text-white'}`}>Teilen</span> tippen
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                      editorial ? 'bg-[var(--awg-canvas-muted)] text-[var(--awg-dark)]' : 'bg-white/10 text-white'
                    }`}
                  >
                    2
                  </span>
                  <AddHomeIcon />
                  <span>
                    <span className={`font-medium ${editorial ? 'text-[var(--awg-dark)]' : 'text-white'}`}>„Zum Home-Bildschirm“</span> wählen
                  </span>
                </li>
              </ol>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
