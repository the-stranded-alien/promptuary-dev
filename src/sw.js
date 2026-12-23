// The offline copy. scripts/offline.mjs fills in the build id and the files after each build.
// Same-origin GET requests only. What people paste is never here: it stays in the tab.
const PREFIX = 'dev-shell-'
const CACHE = `${PREFIX}__BUILD_ID__`
// Needed to open the app, and the code of every tool (kept in the background, see 'keep-tools').
const FILES = ['__FILES__']
const TOOLS = ['__TOOLS__']

// Files with a hash in their name never change, so the last build's copy will do.
async function keep(cache, file) {
  if (await cache.match(file, { ignoreVary: true })) return
  const have = file.startsWith('/assets/') && (await caches.match(file, { ignoreVary: true }))
  await (have ? cache.put(file, have) : cache.add(new Request(file, { cache: file.startsWith('/assets/') ? 'default' : 'reload' })))
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await Promise.all(FILES.map((file) => keep(cache, file)))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    // The build before this one stays, for tabs that still run it
    const old = keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE)
    await Promise.all(old.slice(0, -1).map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  if (event.data !== 'keep-tools') return
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    // A few at a time, so work in the page isn't slowed down
    const queue = [...TOOLS]
    await Promise.all(Array.from({ length: 3 }, async () => {
      for (let file = queue.shift(); file; file = queue.shift()) await keep(cache, file).catch(() => {})
    }))
    event.source?.postMessage('tools-kept')
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname === '/sw.js') return
  if (request.mode === 'navigate') {
    // Every address runs the same page, so the kept one works for all of them
    event.respondWith(fetch(request, { signal: AbortSignal.timeout(4000) }).catch(async () => (await caches.match('/', { cacheName: CACHE })) ?? Response.error()))
    return
  }
  if (!url.pathname.startsWith('/assets/')) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(request, { ignoreVary: true })) ?? Response.error()))
    return
  }
  event.respondWith((async () => {
    const hit = await caches.match(request, { ignoreVary: true })
    if (hit) return hit
    const answer = await fetch(request)
    if (answer.ok) {
      const copy = answer.clone()
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {}))
    }
    return answer
  })())
})
