export type Entry = "client" | "operator"

export interface RouteInput {
  pathname: string
  search: string
  hash: string
  base: string
}

function normalizeBase(base: string): string {
  if (!base || base === "/") return "/"
  return base.endsWith("/") ? base : `${base}/`
}

/** Path inside the deployed app, always starting with /. */
export function appPath(pathname: string, base: string): string {
  const normalized = normalizeBase(base)
  if (normalized === "/") return pathname || "/"
  const prefix = normalized.slice(0, -1)
  if (pathname === prefix) return "/"
  if (pathname.startsWith(normalized)) return pathname.slice(prefix.length) || "/"
  return pathname || "/"
}

function hashRoute(hash: string): string {
  return hash.replace(/^#/, "").split("?")[0] ?? ""
}

/**
 * Client homeowners use the site root.
 * Operators use /pro, including the GitHub Pages base path.
 * ?view=pro and #/pro are fallbacks when a host cannot serve the /pro path.
 */
export function resolveEntry(input: RouteInput): Entry {
  const params = new URLSearchParams(input.search.startsWith("?") ? input.search.slice(1) : input.search)
  if (params.get("view") === "pro" || params.get("pro") === "1") return "operator"

  const hash = hashRoute(input.hash)
  if (hash === "/pro" || hash === "pro" || hash.startsWith("/pro/")) return "operator"

  const path = appPath(input.pathname, input.base)
  if (path === "/pro" || path === "/pro/" || path.startsWith("/pro/")) return "operator"
  return "client"
}

export function clientRootUrl(origin: string, base: string): string {
  return new URL(normalizeBase(base), origin).href
}

export function operatorUrl(origin: string, base: string): string {
  return new URL("pro", clientRootUrl(origin, base)).href
}

export function clientLinkSmsHref(url: string): string {
  return `sms:?&body=${encodeURIComponent(`Turn 2 Electric generator quote: ${url}`)}`
}

export function clientLinkEmailHref(url: string): string {
  const subject = encodeURIComponent("Your Turn 2 Electric generator quote")
  const body = encodeURIComponent(`Open this link to start your Turn 2 Electric generator quote:\n${url}`)
  return `mailto:?subject=${subject}&body=${body}`
}
