import { describe, expect, it } from "vitest"
import {
  APP_SHARE_START_PARAM,
  APP_SHARE_SUBJECT,
  appShareEmailHref,
  appShareMessage,
  appShareSmsHref,
  appShareUrl,
  consumeFreshStart,
} from "../src/lib/app-share.ts"

describe("share app link", () => {
  it("builds the live app URL with a clean start flag", () => {
    expect(appShareUrl("https://turn2-quote-builder.vercel.app")).toBe(
      "https://turn2-quote-builder.vercel.app/?start=1",
    )
    expect(appShareUrl("https://turn2-quote-builder.vercel.app/", "/Customer-quote-builder-/")).toBe(
      "https://turn2-quote-builder.vercel.app/Customer-quote-builder-/?start=1",
    )
    expect(APP_SHARE_START_PARAM).toBe("start")
  })

  it("prefills the SMS and email bodies with the app URL and no exact price", () => {
    const url = appShareUrl("https://turn2-quote-builder.vercel.app")
    const message = appShareMessage(url)
    expect(message).toBe(
      "Hi, here's Turn 2 Electric's generator quote tool. Get your price range in a few minutes: https://turn2-quote-builder.vercel.app/?start=1",
    )
    expect(message).not.toMatch(/\$\d/)
    expect(message).not.toContain("—")

    const sms = appShareSmsHref(url)
    expect(sms.startsWith("sms:?&body=")).toBe(true)
    expect(decodeURIComponent(sms.slice("sms:?&body=".length))).toBe(message)

    const email = appShareEmailHref(url)
    expect(email.startsWith("mailto:?subject=")).toBe(true)
    expect(decodeURIComponent(email)).toContain(APP_SHARE_SUBJECT)
    expect(decodeURIComponent(email)).toContain(message)
    expect(APP_SHARE_SUBJECT).toBe("Your Turn 2 Electric generator quote")
  })

  it("treats the shared start link as a clean wizard entry", () => {
    expect(consumeFreshStart("?start=1", "/", "")).toEqual({ fresh: true, nextUrl: "/" })
    expect(consumeFreshStart("?start=1&utm=tech", "/quote", "#top")).toEqual({
      fresh: true,
      nextUrl: "/quote?utm=tech#top",
    })
    expect(consumeFreshStart("", "/", "")).toEqual({ fresh: false, nextUrl: "/" })
  })
})
