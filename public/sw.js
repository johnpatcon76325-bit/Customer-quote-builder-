const CACHE_PREFIX = "turn2-quote-"
const CACHE = "turn2-quote-v7"
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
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

function isRequiredAsset(url) {
  return /\.(?:js|css)(?:$|\?)/.test(url)
}

async function cacheHtml(response) {
  if (!response.ok) return
  const cache = await caches.open(CACHE)
  const html = await response.clone().text()
  const urls = assetUrls(html)
  const required = urls.filter(isRequiredAsset)
  const optional = urls.filter((url) => !isRequiredAsset(url))
  await Promise.all(required.map((url) => cache.add(url)))
  await cache.put("./index.html", response.clone())
  await cache.put("./", response.clone())
  await Promise.all(optional.map((url) => cache.add(url).catch(() => undefined)))
}

async function precacheShell() {
  const cache = await caches.open(CACHE)
  await cache.addAll(PRECACHE)
  const index = await fetch("./index.html", { cache: "reload" })
  if (!index.ok) throw new Error("Quote shell is unavailable.")
  await cacheHtml(index)
}

async function cachedShell() {
  return (await caches.match("./index.html", { ignoreVary: true })) || (await caches.match("./", { ignoreVary: true }))
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()))
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE).map((key) => caches.delete(key))),
      )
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
          if (response.ok) {
            event.waitUntil(cacheHtml(response.clone()))
            return response
          }
          return cachedShell().then((cached) => cached || response)
        })
        .catch(() => cachedShell()),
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
