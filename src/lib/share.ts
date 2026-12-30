import { COMPANY, LICENSE } from "./catalog.ts"
import { formatPhone, formatServiceAddress, fullName, phoneDigits } from "./lead.ts"
import { formatPriceRange, RANGE_DISCLAIMER } from "./range.ts"
import type { Quote } from "./quote.ts"
import type { Lead } from "./types.ts"

export function quoteModelLabel(quote: Quote): string {
  if (quote.portable) return quote.headline
  if (quote.active) {
    const brand = quote.active.brand === "kohler" ? "Kohler" : "Generac"
    const cooling = quote.active.cooling === "liquid" ? "liquid-cooled" : "air-cooled"
    return `${quote.active.unitKw} kW ${brand} ${cooling}`
  }
  return quote.headline
}

/** Customer SMS / email / print body. Does not change the Service Fusion SMS summary. */
export function buildCustomerQuoteMessage(quote: Quote, lead: Partial<Lead>): string {
  const name = fullName({ firstName: lead.firstName ?? "", lastName: lead.lastName ?? "" })
  const phone =
    lead.phone && phoneDigits(lead.phone).length === 10 ? formatPhone(lead.phone) : (lead.phone?.trim() ?? "")
  const email = lead.email?.trim() ?? ""
  const address = formatServiceAddress({
    street: lead.street ?? "",
    city: lead.city ?? "",
    state: lead.state ?? "",
    zip: lead.zip ?? "",
  })
  const lines = [`${COMPANY} virtual generator quote${name ? ` for ${name}` : ""}`]
  const reach = [phone, email].filter(Boolean).join(" · ")
  if (reach) lines.push(reach)
  if (lead.street?.trim() || lead.city?.trim() || lead.zip?.trim()) lines.push(address)
  lines.push(
    "",
    quoteModelLabel(quote),
    `Estimated price range: ${formatPriceRange(quote.totalCents)}`,
    "",
    RANGE_DISCLAIMER,
    "",
    LICENSE,
  )
  return lines.join("\n")
}

export function customerSmsHref(quote: Quote, lead: Lead): string {
  const digits = phoneDigits(lead.phone)
  const body = encodeURIComponent(buildCustomerQuoteMessage(quote, lead))
  return digits.length === 10 ? `sms:+1${digits}?&body=${body}` : `sms:?&body=${body}`
}

export function customerEmailHref(quote: Quote, lead: Lead): string {
  const subject = encodeURIComponent(`Your ${COMPANY} generator quote`)
  const body = encodeURIComponent(buildCustomerQuoteMessage(quote, lead))
  const to = lead.email.trim()
  return `mailto:${encodeURIComponent(to)}?subject=${subject}&body=${body}`
}

export function techSmsHref(body: string): string {
  return `sms:?&body=${encodeURIComponent(body)}`
}

export function techEmailHref(subject: string, body: string): string {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
