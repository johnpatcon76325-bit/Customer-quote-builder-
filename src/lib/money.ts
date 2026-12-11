/** Integer cents, so catalog prices like $17,150.99 survive the round trip. */
export function toCents(dollars: number): number {
  if (!Number.isFinite(dollars)) return 0
  const negative = dollars < 0
  const [whole, frac] = Math.abs(dollars).toFixed(2).split(".")
  const cents = Number(whole) * 100 + Number(frac)
  return negative ? -cents : cents
}

export function fromCents(cents: number): number {
  return cents / 100
}

/** `percent` is a whole number (10 for 10%). For 7.5%, pass numerator 75 and denominator 1000. */
export function percentOf(cents: number, numerator: number, denominator = 100): number {
  return Math.round((cents * numerator) / denominator)
}

export function formatMoney(cents: number): string {
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Math.abs(cents) / 100)
  return cents < 0 ? `−${formatted}` : formatted
}
