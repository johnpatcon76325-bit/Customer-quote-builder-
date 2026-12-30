import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App.tsx"
import { resolveEntry } from "./lib/route.ts"

const entry = resolveEntry({
  pathname: window.location.pathname,
  search: window.location.search,
  hash: window.location.hash,
  base: import.meta.env.BASE_URL,
})

if (entry === "operator") {
  const manifest = document.createElement("link")
  manifest.rel = "manifest"
  manifest.href = `${import.meta.env.BASE_URL}manifest-pro.webmanifest`
  document.head.appendChild(manifest)

  const capable = document.createElement("meta")
  capable.name = "apple-mobile-web-app-capable"
  capable.content = "yes"
  document.head.appendChild(capable)

  const mobileCapable = document.createElement("meta")
  mobileCapable.name = "mobile-web-app-capable"
  mobileCapable.content = "yes"
  document.head.appendChild(mobileCapable)

  const title = document.createElement("meta")
  title.name = "apple-mobile-web-app-title"
  title.content = "Turn 2 Pro"
  document.head.appendChild(title)

  const status = document.createElement("meta")
  status.name = "apple-mobile-web-app-status-bar-style"
  status.content = "black-translucent"
  document.head.appendChild(status)
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App entry={entry} />
  </StrictMode>,
)

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then(async () => {
      await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller) {
        await new Promise<void>((resolve) => {
          navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true })
        })
      }
      const urls = [
        window.location.href,
        ...[...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>("script[src], link[rel='stylesheet']")].map(
          (node) => ("src" in node && node.src ? node.src : (node as HTMLLinkElement).href),
        ),
      ]
      await Promise.all(urls.map((url) => fetch(url).catch(() => undefined)))
    })
  })
}
