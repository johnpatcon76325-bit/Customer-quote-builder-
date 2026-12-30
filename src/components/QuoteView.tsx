import { useMemo, useState, type FormEvent } from "react"
import { CARD_FEE_PERCENT, COMPANY, LICENSE } from "../lib/catalog.ts"
import { formatMoney } from "../lib/money.ts"
import { PHOTO_SLOTS } from "../lib/options.ts"
import type { Quote, QuoteSection } from "../lib/quote.ts"
import { customerReady, formatServiceAddress, fullName } from "../lib/lead.ts"
import { formatPriceRange, RANGE_DISCLAIMER } from "../lib/range.ts"
import { buildApiPreview } from "../lib/sf/payload.ts"
import { buildCustomerQuoteMessage, customerEmailHref, customerSmsHref, quoteModelLabel } from "../lib/share.ts"
import type { Answers, Lead } from "../lib/types.ts"
import type { SlotPhoto } from "./steps.tsx"
import { Field, Note, controlClass } from "./ui.tsx"

const GROUPS: Array<{ id: QuoteSection; title: string }> = [
  { id: "package", title: "Turnkey package" },
  { id: "electrical", title: "Electrical, ATS, and load shed" },
  { id: "gas_site", title: "Gas and site work" },
  { id: "options", title: "Warranties and add-ons" },
]

interface SendResult {
  estimate?: { number?: string | null; status?: string }
  webhook?: string
}

export function QuoteView({
  quote,
  answers,
  lead,
  onLead,
  photos,
  endpoint,
  onRestart,
  onEditCustomer,
  onSent,
  onTakeoff,
  onChangePackage,
  showTechTools = false,
}: {
  quote: Quote
  answers: Answers
  lead: Lead
  onLead: (patch: Partial<Lead>) => void
  photos: Partial<Record<string, SlotPhoto>>
  endpoint: string
  onRestart: () => void
  onEditCustomer: () => void
  onSent: (result: SendResult | null) => void
  onTakeoff: () => void
  onChangePackage: () => void
  showTechTools?: boolean
}) {
  const [honeypot, setHoneypot] = useState("")
  const [sending, setSending] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [showPayload, setShowPayload] = useState(false)
  const [copied, setCopied] = useState("")
  const photoLabels = PHOTO_SLOTS.filter((slot) => photos[slot.id]).map((slot) => slot.label)
  const preview = useMemo(
    () => buildApiPreview({ quote, answers, lead, photoLabels }),
    [quote, answers, lead, photoLabels],
  )
  const demo = !endpoint
  const included = [
    ...quote.lines.filter((entry) => entry.id === "gas-base"),
    ...quote.lines.filter((entry) => entry.section === "included"),
  ]
  const shareBody = buildCustomerQuoteMessage(quote, lead)

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(label)
    } catch {
      setCopied("Copy failed — select the text instead")
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitError("")
    if (!customerReady(lead)) {
      onEditCustomer()
      return
    }
    if (demo) {
      onSent(null)
      return
    }
    setSending(true)
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          lead,
          answers,
          photos: PHOTO_SLOTS.flatMap((slot) => {
            const photo = photos[slot.id]
            return photo ? [{ slot: slot.id, label: slot.label, ...photo }] : []
          }),
          company_website: honeypot,
        }),
      })
      const data = (await response.json()) as { ok?: boolean; error?: string; estimate?: SendResult["estimate"]; webhook?: string }
      if (!response.ok || !data.ok) throw new Error(data.error || "Turn 2 could not save this quote.")
      onSent({ estimate: data.estimate, webhook: data.webhook })
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Turn 2 could not save this quote.")
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <article className="print-sheet">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="text-[30px] font-bold tracking-[-0.04em]">Your generator quote</h1>
            <p className="mt-2 text-sm text-[#ddd]">
              {fullName(lead)} · {lead.city}, {lead.state}
            </p>
          </div>
          <button type="button" className="no-print min-h-11 text-sm underline underline-offset-4" onClick={onEditCustomer}>
            Edit
          </button>
        </div>

        <div className="glass mt-5 rounded-[32px] px-5 py-5">
          <p className="text-lg font-bold">{quoteModelLabel(quote)}</p>
          <div className="my-4 h-px bg-white/20" />
          <p className="text-sm text-[#ddd]">Estimated price range</p>
          <p className="mt-2 text-[30px] font-bold leading-none tracking-[-0.055em] tabular-nums">{formatPriceRange(quote.totalCents)}</p>
          <p className="mt-4 text-sm leading-relaxed text-[#e5e5e5]">{RANGE_DISCLAIMER}</p>
        </div>

        <div className="glass mt-3.5 rounded-[26px] px-5 py-2">
          <p className="py-3 text-sm font-medium">Included in your installation</p>
          <div className="grid grid-cols-2 gap-x-2">
            {included.map((entry) => (
              <div key={entry.id} className="flex min-h-8 items-center gap-2 text-[12.5px]">
                <span aria-hidden="true">✓</span>
                <span>{shortIncluded(entry.name)}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/15 py-3 text-[13px] text-[#ddd]">
            <span>10% generator discount applied</span>
            <button type="button" className="no-print underline underline-offset-4" onClick={onChangePackage}>
              Change
            </button>
          </div>
        </div>

        <div className="no-print mt-4 grid grid-cols-2 gap-2.5">
          <a href={customerSmsHref(quote, lead)} className="glass flex min-h-[52px] items-center justify-center gap-2 rounded-full text-[15px] font-semibold">
            Text quote
          </a>
          <a href={customerEmailHref(quote, lead)} className="glass flex min-h-[52px] items-center justify-center gap-2 rounded-full text-[15px] font-semibold">
            Email quote
          </a>
        </div>

        <details className="glass mt-4 rounded-[26px] px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold">Itemized estimate</summary>
          <p className="mt-2 text-sm text-[#ddd]">{formatServiceAddress(lead)}</p>
          <p className="text-sm text-[#ddd]">
            {lead.phone} · {lead.email}
          </p>
          <div className="mt-4 space-y-4">
            {GROUPS.map((group) => {
              const lines = quote.lines.filter((entry) => entry.section === group.id)
              if (lines.length === 0) return null
              return (
                <section key={group.id}>
                  <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#ddd]">{group.title}</h2>
                  <ul className="mt-2 divide-y divide-white/10">
                    {lines.map((entry) => (
                      <li key={entry.id} className="flex items-start justify-between gap-4 py-3">
                        <div>
                          <p className="font-medium leading-snug">
                            {entry.name}
                            {entry.quantity > 1 ? ` × ${entry.quantity}` : ""}
                          </p>
                          {entry.detail ? <p className="mt-1 text-sm leading-snug text-[#ddd]">{entry.detail}</p> : null}
                        </div>
                        <p className="shrink-0 font-semibold tabular-nums">{formatMoney(entry.amountCents)}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
          <dl className="mt-2 space-y-2 border-t border-white/15 pt-4 text-sm">
            <Row label="Subtotal" value={formatMoney(quote.subtotalCents)} />
            <Row label="10% Generator Discount" value={formatMoney(-quote.discountCents)} />
            {quote.taxCents > 0 ? <Row label="NC sales/service tax (7.5%)" value={formatMoney(quote.taxCents)} /> : null}
            <Row label="Engine estimate" value={formatMoney(quote.totalCents)} />
            <Row label="Displayed range" value={formatPriceRange(quote.totalCents)} />
          </dl>
          <div className="mt-4 space-y-2 text-sm leading-relaxed text-[#ddd]">
            <p>{RANGE_DISCLAIMER}</p>
            <p>{quote.taxNote}</p>
            <p>Financing available. Ask {COMPANY} for monthly options.</p>
            <p>
              Card payments add a {CARD_FEE_PERCENT}% processing fee ({formatMoney(quote.cardFeeCents)} on this estimate). Check and ACH are not charged this
              fee.
            </p>
            <p>{LICENSE}</p>
          </div>
        </details>

        {quote.warnings.length > 0 ? (
          <div className="mt-4">
            <Note>
              <p className="font-semibold">How this size was chosen</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {quote.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </Note>
          </div>
        ) : null}

        <p className="mt-4 hidden text-sm print:block">{RANGE_DISCLAIMER}</p>
        <pre className="mt-4 hidden whitespace-pre-wrap text-sm print:block">{shareBody}</pre>
      </article>

      <form id="lead-form" className="no-print mt-6 space-y-4" onSubmit={onSubmit}>
        <Field label="Notes for the estimator" hint="Gate codes, dogs, HOA, anything we should know.">
          <textarea className={`${controlClass} min-h-24 py-1`} value={lead.notes} onChange={(event) => onLead({ notes: event.target.value })} />
        </Field>
        <label className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
          Company website
          <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} />
        </label>
        {submitError ? <Note tone="warn">{submitError}</Note> : null}
        {demo ? (
          <p className="text-sm leading-relaxed text-[#ddd]">
            Preview / Demo Mode. No quote endpoint is configured, so nothing is posted. Sending still opens the thank-you screen.
          </p>
        ) : null}
        <button
          type="submit"
          disabled={sending}
          className="btn-primary flex min-h-14 w-full items-center justify-center gap-2 rounded-full text-base font-bold disabled:opacity-60"
        >
          {sending ? "Sending…" : "Send quote to Turn 2"}
          <span aria-hidden="true">→</span>
        </button>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="glass min-h-11 rounded-full px-4 text-sm font-semibold" onClick={() => void copy(shareBody, "Quote copied")}>
            Copy quote
          </button>
          <button type="button" className="glass min-h-11 rounded-full px-4 text-sm font-semibold" onClick={() => window.print()}>
            Print / Save quote
          </button>
          {showTechTools ? (
            <button type="button" className="glass min-h-11 rounded-full px-4 text-sm font-semibold" onClick={onTakeoff}>
              Tech takeoff
            </button>
          ) : null}
          {demo && showTechTools ? (
            <button type="button" className="glass min-h-11 rounded-full px-4 text-sm font-semibold" onClick={() => setShowPayload((value) => !value)}>
              {showPayload ? "Hide payload" : "Preview payload"}
            </button>
          ) : null}
          <button type="button" className="min-h-11 px-3 text-sm text-[#ddd]" onClick={onRestart}>
            Start over
          </button>
          {copied ? <span className="self-center text-sm">{copied}</span> : null}
        </div>
      </form>

      {demo && showTechTools && showPayload ? (
        <section id="sf-payload" className="no-print glass mt-6 rounded-[26px] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Service Fusion payload</h2>
              <p className="mt-1 text-sm leading-relaxed text-[#ddd]">OAuth stays on the server. customer_name is the homeowner until Service Fusion returns an id.</p>
            </div>
            <button type="button" className="btn-primary min-h-11 shrink-0 rounded-full px-3 text-sm font-bold" onClick={() => void copy(JSON.stringify(preview, null, 2), "Payload copied")}>
              Copy JSON
            </button>
          </div>
          <pre className="mt-4 max-h-96 overflow-auto text-xs leading-relaxed text-white/90">{JSON.stringify(preview, null, 2)}</pre>
        </section>
      ) : null}
    </div>
  )
}

function shortIncluded(name: string): string {
  if (name.toLowerCase().includes("gas")) return name.toLowerCase().includes("propane") ? "Propane line" : "Natural gas line"
  if (name.toLowerCase().includes("pad")) return "Generator pad"
  if (name.toLowerCase().includes("warranty") && name.toLowerCase().includes("5")) return "5-year warranty"
  if (name.toLowerCase().includes("permit")) return "Standard permits"
  if (name.toLowerCase().includes("maintenance")) return "1st-year maintenance"
  if (name.toLowerCase().includes("craftsmanship") || name.toLowerCase().includes("labor")) return "Lifetime labor"
  return name
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}
