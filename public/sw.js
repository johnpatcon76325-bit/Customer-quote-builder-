const CACHE = "turn2-quote-v6"
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest-pro.webmanifest",
  "./favicon-32.png",
  "./apple-touch-icon.png",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-192-maskable.png",
  "./icon-512-maskable.png",
  "./brand/logo-clear.png",
  "./brand/logo-original.png",
]

function assetUrls(html) {
  return [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((match) => new URL(match[1], self.registration.scope).href)
    .filter((url) => url.startsWith(self.registration.scope))
}

async function cacheHtml(response) {
  const cache = await caches.open(CACHE)
  const html = await response.clone().text()
  await cache.put("./index.html", response.clone())
  await cache.put("./", response.clone())
  await Promise.all(assetUrls(html).map((url) => cache.add(url).catch(() => undefined)))
}

async function precacheShell() {
  const cache = await caches.open(CACHE)
  await cache.addAll(PRECACHE)
  const index = await fetch("./index.html", { cache: "reload" })
  await cacheHtml(index)
  await Promise.all(["./pro", "./pro/"].map((url) => cache.add(url).catch(() => undefined)))
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()))
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          event.waitUntil(cacheHtml(response.clone()))
          return response
        })
        .catch(() =>
          caches.match("./index.html", { ignoreVary: true }).then((cached) => cached || caches.match("./", { ignoreVary: true })),
        ),
    )
    return
  }

  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cached) => {
      const fetched = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request.url, copy))
          }
          return response
        })
        .catch(() => cached)
      return cached || fetched
    }),
  )
})
