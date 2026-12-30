import { COMPANY } from "./catalog.ts"

export const APP_SHARE_START_PARAM = "start"
export const APP_SHARE_SUBJECT = `Your ${COMPANY} generator quote`

export function appShareUrl(origin: string, baseUrl = "/"): string {
  const originClean = origin.replace(/\/$/, "")
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`
  return `${originClean}${base}?${APP_SHARE_START_PARAM}=1`
}

export function appShareMessage(url: string): string {
  return `Hi, here's ${COMPANY}'s generator quote tool. Get your price range in a few minutes: ${url}`
}

export function appShareSmsHref(url: string): string {
  return `sms:?&body=${encodeURIComponent(appShareMessage(url))}`
}

export function appShareEmailHref(url: string): string {
  return `mailto:?subject=${encodeURIComponent(APP_SHARE_SUBJECT)}&body=${encodeURIComponent(appShareMessage(url))}`
}

export function consumeFreshStart(search: string, pathname: string, hash = ""): { fresh: boolean; nextUrl: string } {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
  if (params.get(APP_SHARE_START_PARAM) !== "1") {
    return { fresh: false, nextUrl: `${pathname}${search}${hash}` }
  }
  params.delete(APP_SHARE_START_PARAM)
  const query = params.toString()
  return { fresh: true, nextUrl: `${pathname}${query ? `?${query}` : ""}${hash}` }
}
