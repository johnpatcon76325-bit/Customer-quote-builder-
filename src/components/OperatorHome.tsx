import { useEffect, useState } from "react"
import { clientLinkEmailHref, clientLinkSmsHref, clientRootUrl } from "../lib/route.ts"
import { Logo } from "./Logo.tsx"

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
}

function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
}

export function OperatorHome({
  onStartQuote,
  onTakeoff,
}: {
  onStartQuote: () => void
  onTakeoff: () => void
}) {
  const clientUrl = clientRootUrl(window.location.origin, import.meta.env.BASE_URL)
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(() => isStandalone())
  const [copied, setCopied] = useState("")
  const ios = isIos()

  useEffect(() => {
    function onPrompt(event: Event) {
      event.preventDefault()
      setInstallEvent(event as InstallPromptEvent)
    }
    function onInstalled() {
      setInstalled(true)
      setInstallEvent(null)
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(clientUrl)
      setCopied("Client link copied")
    } catch {
      setCopied("Copy failed — select the link instead")
    }
  }

  async function shareLink() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Turn 2 Electric generator quote", text: "Start your Turn 2 Electric generator quote.", url: clientUrl })
        return
      } catch {
        // Fall through to copy if the share sheet is cancelled or unavailable.
      }
    }
    await copyLink()
  }

  async function install() {
    if (!installEvent) return
    await installEvent.prompt()
    const choice = await installEvent.userChoice
    if (choice.outcome === "accepted") setInstalled(true)
    setInstallEvent(null)
  }

  return (
    <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 pb-8 pt-8">
      <div className="glass grid size-28 place-items-center self-center rounded-[32px] p-3">
        <Logo className="h-auto w-full" />
      </div>
      <h1 className="mt-6 text-[32px] font-bold leading-[1.05] tracking-[-0.04em]">Operator</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#ddd]">
        Install this app, share the homeowner link, run a quote in person, or open the truck takeoff.
      </p>

      <section className="glass mt-5 rounded-[26px] p-4">
        <h2 className="text-lg font-bold">Share client link</h2>
        <p className="mt-2 break-all text-sm text-[#ddd]">{clientUrl}</p>
        <button
          type="button"
          className="btn-primary mt-4 flex min-h-14 w-full items-center justify-center rounded-full text-base font-bold"
          onClick={() => void shareLink()}
        >
          Share client link
        </button>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <a href={clientLinkSmsHref(clientUrl)} className="btn-primary flex min-h-12 items-center justify-center rounded-full text-sm font-bold">
            Text
          </a>
          <a href={clientLinkEmailHref(clientUrl)} className="glass flex min-h-12 items-center justify-center rounded-full text-sm font-semibold">
            Email
          </a>
          <button type="button" className="glass flex min-h-12 items-center justify-center rounded-full text-sm font-semibold" onClick={() => void copyLink()}>
            Copy
          </button>
        </div>
        {copied ? <p className="mt-2 text-sm">{copied}</p> : null}
      </section>

      <section className="glass mt-4 rounded-[26px] p-4">
        <h2 className="text-lg font-bold">Install on this phone</h2>
        {installed ? (
          <p className="mt-2 text-sm text-[#ddd]">This phone is already running the operator app.</p>
        ) : (
          <>
            <p className="mt-2 text-sm leading-relaxed text-[#ddd]">
              iPhone: tap Share, then Add to Home Screen.
            </p>
            {installEvent ? (
              <button type="button" className="btn-primary mt-3 flex min-h-12 w-full items-center justify-center rounded-full text-sm font-bold" onClick={() => void install()}>
                Install app
              </button>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-[#ddd]">
                {ios ? "Use Safari for Add to Home Screen." : "Android: tap Install app when Chrome offers it, or use the browser menu and Install app."}
              </p>
            )}
          </>
        )}
      </section>

      <button
        type="button"
        className="btn-primary mt-5 flex min-h-14 w-full items-center justify-center rounded-full text-base font-bold"
        onClick={onStartQuote}
      >
        Run a quote
      </button>
      <button type="button" className="glass mt-3 flex min-h-14 w-full items-center justify-center rounded-full text-base font-semibold" onClick={onTakeoff}>
        Open takeoff sheet
      </button>
    </div>
  )
}
