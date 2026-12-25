// IRON & FLOW service worker: lets the installed app open offline.
const CACHE = 'ironflow-v23'
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  // Pages: network first so updates show up, cache when offline.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        // Only the app itself is the offline page, not the privacy or delete-account pages.
        const path = new URL(req.url).pathname
        if (res.ok && (path.endsWith('/') || path.endsWith('/index.html'))) {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('./index.html', copy))
        }
        return res
      }).catch(() => caches.match('./index.html')),
    )
    return
  }
  // Hashed assets and icons: cache first.
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)) }
      return res
    })),
  )
})
