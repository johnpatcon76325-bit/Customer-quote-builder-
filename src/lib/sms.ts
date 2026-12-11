import { COMPANY, LICENSE, VIRTUAL_ESTIMATE_BANNER } from "./catalog.ts"
import { formatMoney } from "./money.ts"
import type { Quote } from "./quote.ts"

export function buildSmsSummary(quote: Quote, name?: string): string {
  const who = name?.trim() ? ` for ${name.trim()}` : ""
  return [
    `${COMPANY} virtual generator quote${who}`,
    quote.headline,
    `Estimated total ${formatMoney(quote.totalCents)} after the 10% generator discount`,
    VIRTUAL_ESTIMATE_BANNER,
    "Financing available. Card payments add a 4% processing fee.",
    LICENSE,
  ].join("\n")
}
