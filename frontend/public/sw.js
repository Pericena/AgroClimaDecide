/* Service worker de AgroClima.
   - Navegación: red primero; si no hay red, la última página guardada.
   - Archivos propios (JS, CSS, imágenes, GeoJSON): primero caché y se actualiza en segundo plano.
   - Datos climáticos (NASA POWER / Open-Meteo): NO se cachean aquí; la app ya guarda la última consulta. */
const VERSION = 'agroclima-v2'
const SHELL = ['./', 'app/', 'manifest.webmanifest', 'favicon.svg', 'icon-192.png', 'data/santacruz.geojson']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(SHELL.map((p) => new URL(p, self.registration.scope.replace(/app\/$/, '')).href)))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  const sameOrigin = url.origin === self.location.origin
  const isTile = url.hostname.endsWith('arcgisonline.com')

  if (!sameOrigin && !isTile) return // clima, Firebase y fuentes: directo a la red

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(VERSION).then((c) => c.put(req, copy))
          return res
        })
        .catch(() => caches.match(req).then((r) => r || caches.match(new URL('app/', self.registration.scope.replace(/app\/$/, '')).href))),
    )
    return
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(VERSION).then((c) => c.put(req, copy))
          }
          return res
        })
        .catch(() => cached)
      return cached || network
    }),
  )
})

// Al tocar una notificación, se abre (o se enfoca) la app
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus()
      return self.clients.openWindow(url)
    }),
  )
})
