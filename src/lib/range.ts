/**
 * Customer-facing price range. The pricing engine still returns exact cents.
 * Display rounds that estimate to whole dollars, then shows ±$2,000.
 *
 * Floor rule (confirm with Jack): the low end is never negative. A $1,161
 * portable interlock would otherwise show −$839, so the low end stops at $0.
 */
export const RANGE_PAD_DOLLARS = 2000
export const RANGE_FLOOR_DOLLARS = 0
export const RANGE_DISCLAIMER =
  "This range is based on the photos and information you provided. Final pricing is confirmed after an on-site review."

export interface PriceRange {
  estimateDollars: number
  lowDollars: number
  highDollars: number
  floored: boolean
}

export function roundToWholeDollars(cents: number): number {
  if (!Number.isFinite(cents)) return 0
  return Math.round(cents / 100)
}

export function priceRangeFromCents(totalCents: number): PriceRange {
  const estimateDollars = Math.max(0, roundToWholeDollars(totalCents))
  const rawLow = estimateDollars - RANGE_PAD_DOLLARS
  const lowDollars = Math.max(RANGE_FLOOR_DOLLARS, rawLow)
  return {
    estimateDollars,
    lowDollars,
    highDollars: estimateDollars + RANGE_PAD_DOLLARS,
    floored: rawLow < RANGE_FLOOR_DOLLARS,
  }
}

export function formatWholeDollars(dollars: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(dollars)
}

export function formatPriceRange(totalCents: number): string {
  const range = priceRangeFromCents(totalCents)
  return `${formatWholeDollars(range.lowDollars)} – ${formatWholeDollars(range.highDollars)}`
}
