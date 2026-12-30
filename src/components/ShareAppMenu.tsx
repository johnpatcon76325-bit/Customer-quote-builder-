import { useEffect, useId, useRef, useState } from "react"
import { appShareEmailHref, appShareMessage, appShareSmsHref, appShareUrl, APP_SHARE_SUBJECT } from "../lib/app-share.ts"

export function ShareAppMenu() {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const [canNativeShare, setCanNativeShare] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const url = typeof window === "undefined" ? "" : appShareUrl(window.location.origin, import.meta.env.BASE_URL)
  const message = appShareMessage(url)

  useEffect(() => {
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function")
  }, [])

  useEffect(() => {
    if (!open) return
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener("mousedown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setCopyFailed(false)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
      setCopyFailed(true)
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title: APP_SHARE_SUBJECT, text: message, url })
      setOpen(false)
    } catch {
      // Keep the fallback actions if the share sheet is cancelled.
    }
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        className="glass flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-semibold"
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        Share
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-40 mt-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-[22px] border border-white/25 bg-[#141414] p-2 shadow-[0_16px_40px_rgba(0,0,0,0.55)]"
        >
          {canNativeShare ? (
            <button
              type="button"
              role="menuitem"
              className="flex min-h-12 w-full items-center rounded-[16px] px-4 text-left text-sm font-semibold"
              onClick={() => void nativeShare()}
            >
              Share with phone
            </button>
          ) : null}
          <a
            role="menuitem"
            href={appShareSmsHref(url)}
            className="flex min-h-12 w-full items-center rounded-[16px] px-4 text-sm font-semibold"
            onClick={() => setOpen(false)}
          >
            Text
          </a>
          <a
            role="menuitem"
            href={appShareEmailHref(url)}
            className="flex min-h-12 w-full items-center rounded-[16px] px-4 text-sm font-semibold"
            onClick={() => setOpen(false)}
          >
            Email
          </a>
          <button
            type="button"
            role="menuitem"
            className="flex min-h-12 w-full items-center rounded-[16px] px-4 text-left text-sm font-semibold"
            onClick={() => void copyLink()}
          >
            {copied ? "Link copied" : "Copy link"}
          </button>
          {copyFailed ? (
            <p className="px-4 py-2 text-sm text-[#ffd0d2]">
              Copy failed. Select this link:
              <span className="mt-1 block select-all break-all text-white">{url}</span>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
