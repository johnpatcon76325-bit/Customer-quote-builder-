import { COMPANY, LICENSE, VIRTUAL_ESTIMATE_BANNER } from "./catalog.ts"
import { formatPhone, formatServiceAddress, fullName, phoneDigits } from "./lead.ts"
import { formatMoney } from "./money.ts"
import type { Quote } from "./quote.ts"
import type { Lead } from "./types.ts"

export function buildSmsSummary(quote: Quote, lead?: Partial<Lead> | string): string {
  const contact: Partial<Lead> =
    typeof lead === "string" ? { firstName: lead, lastName: "" } : (lead ?? {})
  const name = fullName({ firstName: contact.firstName ?? "", lastName: contact.lastName ?? "" })
  const phone =
    contact.phone && phoneDigits(contact.phone).length === 10 ? formatPhone(contact.phone) : (contact.phone?.trim() ?? "")
  const email = contact.email?.trim() ?? ""
  const address = formatServiceAddress({
    street: contact.street ?? "",
    city: contact.city ?? "",
    state: contact.state ?? "",
    zip: contact.zip ?? "",
  })
  const lines = [`${COMPANY} virtual generator quote${name ? ` for ${name}` : ""}`]
  const reach = [phone, email].filter(Boolean).join(" · ")
  if (reach) lines.push(reach)
  if (contact.street?.trim() || contact.city?.trim() || contact.zip?.trim()) lines.push(address)
  lines.push(
    quote.headline,
    `Estimated total ${formatMoney(quote.totalCents)} after the 10% generator discount`,
    VIRTUAL_ESTIMATE_BANNER,
    "Financing available. Card payments add a 4% processing fee.",
    LICENSE,
  )
  return lines.join("\n")
}
