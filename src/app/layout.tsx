import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import './globals.css'

// Dark olive from --background in globals.css.
const brand = '#25241b'

export const metadata: Metadata = {
  title: 'AWG Onboarding',
  description: 'Kunden-Onboarding-Plattform für AWG',
  applicationName: 'AWG',
  appleWebApp: {
    capable: true,
    title: 'AWG',
    statusBarStyle: 'black-translucent',
  },
  // Next.js emits the standard mobile-web-app-capable tag. Older iOS still
  // reads the apple-prefixed name, so keep both.
  other: {
    'apple-mobile-web-app-capable': 'yes',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: brand,
  colorScheme: 'dark',
}

// Chrome fires beforeinstallprompt from a valid manifest alone (no service
// worker). A fetch handler is intentionally omitted so Supabase auth cookies
// and API responses are never intercepted or cached.
const installPromptScript = `
(function () {
  var KEY = 'awg-pwa-install-dismissed'
  function installed() {
    try {
      if (window.matchMedia('(display-mode: standalone)').matches) return true
      if (window.matchMedia('(display-mode: fullscreen)').matches) return true
      if (window.navigator.standalone === true) return true
    } catch (e) {}
    return false
  }
  function dismissed() {
    try { return localStorage.getItem(KEY) === '1' } catch (e) { return false }
  }
  function mobile() {
    try { return window.matchMedia('(max-width: 1023px)').matches } catch (e) { return false }
  }
  window.addEventListener('beforeinstallprompt', function (event) {
    if (installed() || dismissed() || !mobile()) return
    event.preventDefault()
    window.__awgDeferredInstall = event
    window.dispatchEvent(new Event('awg-installprompt'))
  })
})()
`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="de" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Script id="awg-pwa-install" strategy="beforeInteractive">
          {installPromptScript}
        </Script>
        {children}
      </body>
    </html>
  )
}
