// Generated from scripts/sw-template.js during `npm run build`.
const VERSION = '__VERSION__', FILES = __FILES__, CACHE = 'showroom-app-' + VERSION
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('showroom-app-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())))
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting() })
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  // Only the app's own files are cached. Supabase data and private photographs never pass through this cache.
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return
  if (e.request.mode === 'navigate') { e.respondWith(caches.match('/index.html').then(r => r || fetch(e.request))); return }
  // The connection settings can change without a new build: ask the server first, fall back to the saved copy.
  if (u.pathname === '/config.js') { e.respondWith(fetch(e.request, { cache: 'no-store', signal: AbortSignal.timeout(4000) }).then(async r => { if (!r.ok) throw new Error(String(r.status)); const c = await caches.open(CACHE); await c.put('/config.js', r.clone()); return r }).catch(() => caches.match('/config.js').then(r => r || Response.error()))); return }
  e.respondWith(caches.match(u.pathname).then(r => r || fetch(e.request)))
})
