import { describe, expect, it } from "vitest"
import { buildQuote } from "../src/lib/quote.ts"
import {
  formatPriceRange,
  priceRangeFromCents,
  RANGE_DISCLAIMER,
  RANGE_PAD_DOLLARS,
  roundToWholeDollars,
} from "../src/lib/range.ts"
import { buildSmsSummary } from "../src/lib/sms.ts"
import { buildCustomerQuoteMessage, customerEmailHref, customerSmsHref } from "../src/lib/share.ts"
import { emptyLead } from "../src/lib/types.ts"
import { answered } from "./helpers.ts"

describe("customer price range", () => {
  it("rounds the engine estimate to whole dollars and pads $2,000", () => {
    expect(RANGE_PAD_DOLLARS).toBe(2000)
    expect(roundToWholeDollars(1_715_099)).toBe(17151)
    const range = priceRangeFromCents(1_536_000)
    expect(range.estimateDollars).toBe(15360)
    expect(range.lowDollars).toBe(13360)
    expect(range.highDollars).toBe(17360)
    expect(range.floored).toBe(false)
    expect(formatPriceRange(1_536_000)).toBe("$13,360 – $17,360")
  })

  it("shows a package size as the same ±$2,000 range as the quote summary", () => {
    const quote = buildQuote(answered({ sqft: "2000_3000", brand: "kohler", kwOverride: 20 }))
    expect(formatPriceRange(quote.totalCents)).toMatch(/^\$[\d,]+ – \$[\d,]+$/)
    expect(formatPriceRange(quote.totalCents)).not.toBe("$17,151")
    const generac = buildQuote(answered({ sqft: "2000_3000", brand: "generac", kwOverride: 20 }))
    expect(generac.active?.unitKw).toBe(20)
    expect(generac.active?.catalogKw).toBe(22)
    expect(generac.lines.find((entry) => entry.id === "package")?.name).toBe("22kW Generac Air Cooled Turnkey Install")
  })

  it("floors a low end that would go negative, including the $1,161 portable case", () => {
    const range = priceRangeFromCents(116_100)
    expect(range.estimateDollars).toBe(1161)
    expect(range.lowDollars).toBe(0)
    expect(range.highDollars).toBe(3161)
    expect(range.floored).toBe(true)
    expect(formatPriceRange(116_100)).toBe("$0 – $3,161")
  })

  it("never shows a negative low end or cents", () => {
    expect(priceRangeFromCents(0).lowDollars).toBe(0)
    expect(priceRangeFromCents(-5000).lowDollars).toBe(0)
    expect(formatPriceRange(199_950)).toBe("$0 – $4,000")
    expect(formatPriceRange(200_000)).toBe("$0 – $4,000")
    expect(formatPriceRange(200_100)).toBe("$1 – $4,001")
  })

  it("puts the exact disclaimer on the customer SMS and email body", () => {
    const quote = buildQuote(answered({ brand: "portable", portableAmps: 50 }))
    const body = buildCustomerQuoteMessage(quote, {
      firstName: "Sarah",
      lastName: "Mitchell",
      phone: "(919) 555-0142",
      email: "sarah.mitchell@example.com",
      street: "124 Oakwood Drive",
      city: "Cary",
      state: "NC",
      zip: "27513",
    })
    expect(body).toContain(RANGE_DISCLAIMER)
    expect(body).toContain("Estimated price range:")
    expect(body).not.toMatch(/\$\d+\.\d{2}/)
    expect(RANGE_DISCLAIMER).toBe(
      "This range is based on the photos and information you provided. Final pricing is confirmed after an on-site review.",
    )
  })

  it("puts the range and disclaimer on SMS, email, print, and the follow-up SMS, without the exact total", () => {
    const quote = buildQuote(answered())
    const lead = {
      ...emptyLead(),
      firstName: "Sarah",
      lastName: "Mitchell",
      phone: "(919) 555-0142",
      email: "sarah.mitchell@example.com",
      street: "124 Oakwood Drive",
      city: "Cary",
      state: "NC",
      zip: "27513",
    }
    const range = formatPriceRange(quote.totalCents)
    const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(quote.totalCents / 100)
    const printBody = buildCustomerQuoteMessage(quote, lead)
    const smsBody = decodeURIComponent(customerSmsHref(quote, lead).split("body=")[1] ?? "")
    const emailHref = customerEmailHref(quote, lead)
    const emailBody = decodeURIComponent(emailHref.split("body=")[1] ?? "")
    const followUp = buildSmsSummary(quote, lead)

    for (const text of [printBody, smsBody, emailBody, followUp]) {
      expect(text).toContain(`Estimated price range: ${range}`)
      expect(text).toContain(RANGE_DISCLAIMER)
      expect(text).not.toContain(exact)
      expect(text).not.toContain("Estimated total")
      expect(text).not.toMatch(/\$\d+\.\d{2}/)
    }
  })
})
