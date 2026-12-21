/* AWG Service Worker: nur Web-Push. Kein Fetch-Handler, damit Auth-Cookies
   und API-Antworten nicht abgefangen oder zwischengespeichert werden. */

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = { title: 'AWG', body: event.data ? event.data.text() : '' }
  }

  const title = typeof payload.title === 'string' && payload.title.trim() ? payload.title : 'AWG'
  const href = safeHref(payload.href)
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof payload.body === 'string' ? payload.body : '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { href },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const href = safeHref(event.notification.data && event.notification.data.href)
  const target = new URL(href, self.location.origin).href

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          if ('navigate' in client) {
            return client.navigate(target).then((opened) => (opened ? opened.focus() : client.focus()))
          }
          return client.focus()
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target)
      return undefined
    }),
  )
})

function safeHref(value) {
  if (typeof value !== 'string') return '/'
  const href = value.trim()
  if (!href.startsWith('/') || href.startsWith('//') || href.includes('\\') || href.includes('://')) {
    return '/'
  }
  return href
}
