import { useMemo, useState, type FormEvent } from "react"
import { CARD_FEE_PERCENT, COMPANY, LICENSE, VIRTUAL_ESTIMATE_BANNER } from "../lib/catalog.ts"
import { formatMoney } from "../lib/money.ts"
import { PHOTO_SLOTS } from "../lib/options.ts"
import type { Quote, QuoteSection } from "../lib/quote.ts"
import { buildApiPreview } from "../lib/sf/payload.ts"
import { buildSmsSummary } from "../lib/sms.ts"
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
}: {
  quote: Quote
  answers: Answers
  lead: Lead
  onLead: (patch: Partial<Lead>) => void
  photos: Partial<Record<string, SlotPhoto>>
  endpoint: string
  onRestart: () => void
}) {
  const [errors, setErrors] = useState<Partial<Record<keyof Lead, string>>>({})
  const [honeypot, setHoneypot] = useState("")
  const [sending, setSending] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [result, setResult] = useState<SendResult | null>(null)
  const [copied, setCopied] = useState("")
  const [showPayload, setShowPayload] = useState(!endpoint)
  const photoLabels = PHOTO_SLOTS.filter((slot) => photos[slot.id]).map((slot) => slot.label)
  const preview = useMemo(
    () => buildApiPreview({ quote, answers, lead, photoLabels }),
    [quote, answers, lead, photoLabels],
  )
  const demo = !endpoint

  function edit(key: keyof Lead, value: string) {
    onLead({ [key]: value })
    setErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(label)
    } catch {
      setCopied("Copy failed — select the text instead")
    }
  }

  function validate(): boolean {
    const next: Partial<Record<keyof Lead, string>> = {}
    if (!lead.name.trim()) next.name = "Add your name."
    if (lead.phone.replace(/\D/g, "").length < 10) next.phone = "Use a 10-digit phone number."
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email.trim())) next.email = "Add a real email."
    if (!lead.street.trim()) next.street = "Add the street address."
    if (!lead.city.trim()) next.city = "Add the city."
    if (!/^\d{5}(?:-\d{4})?$/.test(lead.zip.trim())) next.zip = "Use a 5-digit ZIP."
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitError("")
    if (!validate()) {
      document.getElementById("lead-form")?.scrollIntoView({ behavior: "smooth", block: "start" })
      return
    }
    if (demo) {
      setShowPayload(true)
      document.getElementById("sf-payload")?.scrollIntoView({ behavior: "smooth", block: "start" })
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
      setResult({ estimate: data.estimate, webhook: data.webhook })
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Turn 2 could not save this quote.")
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <article className="print-sheet rounded-3xl border border-line bg-card px-4 py-5 shadow-[0_16px_40px_rgba(16,32,51,0.06)] sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-serif text-2xl leading-none">{COMPANY}</p>
            <p className="mt-1 text-sm text-muted">{LICENSE}</p>
          </div>
          <p className="text-right text-sm text-muted">
            {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
            <span className="mt-1 block">Virtual quote</span>
          </p>
        </div>
        <h1 className="mt-5 font-serif text-[1.7rem] leading-tight">{quote.headline}</h1>
        <p className="mt-3 font-serif text-5xl leading-none tabular-nums">{formatMoney(quote.totalCents)}</p>
        <p className="mt-3 rounded-2xl bg-warn-bg px-3 py-2 text-sm font-semibold leading-snug text-warn">{VIRTUAL_ESTIMATE_BANNER}</p>
        <p className="mt-3 text-sm text-muted">
          {photoLabels.length > 0 ? `${photoLabels.length} of 4 site photos attached.` : "No site photos yet. You can still send the quote."}{" "}
          {quote.ready ? "Questionnaire complete." : "Some site answers are still open, so treat this as a preview."}
        </p>

        <div className="mt-6 space-y-5">
          {GROUPS.map((group) => {
            const lines = quote.lines.filter((entry) => entry.section === group.id)
            if (lines.length === 0) return null
            return (
              <section key={group.id}>
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{group.title}</h2>
                <ul className="mt-2 divide-y divide-line">
                  {lines.map((entry) => (
                    <li key={entry.id} className="flex items-start justify-between gap-4 py-3">
                      <div>
                        <p className="font-medium leading-snug">
                          {entry.name}
                          {entry.quantity > 1 ? ` × ${entry.quantity}` : ""}
                        </p>
                        {entry.detail ? <p className="mt-1 text-sm leading-snug text-muted">{entry.detail}</p> : null}
                      </div>
                      <p className="shrink-0 font-semibold tabular-nums">{formatMoney(entry.amountCents)}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>

        <dl className="mt-2 space-y-2 border-t border-line pt-4">
          <Row label="Subtotal" value={formatMoney(quote.subtotalCents)} />
          <Row label="10% Generator Discount" value={formatMoney(-quote.discountCents)} accent />
          {quote.taxCents > 0 ? <Row label="NC sales/service tax (7.5%)" value={formatMoney(quote.taxCents)} /> : null}
          <div className="flex items-baseline justify-between gap-4 pt-2">
            <dt className="font-serif text-2xl">Estimated total</dt>
            <dd className="font-serif text-3xl tabular-nums">{formatMoney(quote.totalCents)}</dd>
          </div>
        </dl>

        <section className="mt-5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Included</h2>
          <ul className="mt-2 divide-y divide-line">
            {quote.lines
              .filter((entry) => entry.section === "included")
              .map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-4 py-2 text-sm">
                  <span>
                    {entry.name}
                    {entry.detail ? <span className="mt-0.5 block text-muted">{entry.detail}</span> : null}
                  </span>
                  <span className="font-semibold text-good">Included</span>
                </li>
              ))}
          </ul>
        </section>

        <div className="mt-5 space-y-2 text-sm leading-relaxed text-muted">
          <p>{quote.taxNote}</p>
          <p>Financing available. Ask {COMPANY} for monthly options.</p>
          <p>
            Card payments add a {CARD_FEE_PERCENT}% processing fee ({formatMoney(quote.cardFeeCents)} on this estimate). Check and ACH are not charged this fee.
          </p>
          <p>{LICENSE}</p>
        </div>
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
      </article>

      <form id="lead-form" className="no-print mt-6 space-y-4" onSubmit={onSubmit}>
        <div>
          <h2 className="font-serif text-2xl">Send this to {COMPANY}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {demo
              ? "Preview / Demo Mode. No quote endpoint is configured, so nothing is sent. The Service Fusion payload below is exactly what the bridge posts once the API key is set."
              : "We'll create a Pending Review estimate in Service Fusion and follow up from your photos."}
          </p>
        </div>
        {result ? (
          <Note tone="good">
            Estimate {result.estimate?.number ? `#${result.estimate.number}` : "saved"} in Service Fusion
            {result.estimate?.status ? ` (${result.estimate.status})` : ""}.
            {result.webhook === "failed" ? " The text follow-up did not send — the office still has the estimate." : ""}
          </Note>
        ) : (
          <>
            <Field label="Name" error={errors.name}>
              <input className={controlClass} autoComplete="name" value={lead.name} onChange={(event) => edit("name", event.target.value)} />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <input className={controlClass} inputMode="tel" autoComplete="tel" value={lead.phone} onChange={(event) => edit("phone", event.target.value)} />
            </Field>
            <Field label="Email" error={errors.email}>
              <input className={controlClass} inputMode="email" autoComplete="email" value={lead.email} onChange={(event) => edit("email", event.target.value)} />
            </Field>
            <Field label="Street address" error={errors.street}>
              <input className={controlClass} autoComplete="street-address" value={lead.street} onChange={(event) => edit("street", event.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="City" error={errors.city}>
                <input className={controlClass} autoComplete="address-level2" value={lead.city} onChange={(event) => edit("city", event.target.value)} />
              </Field>
              <Field label="ZIP" error={errors.zip}>
                <input className={controlClass} inputMode="numeric" autoComplete="postal-code" value={lead.zip} onChange={(event) => edit("zip", event.target.value)} />
              </Field>
            </div>
            <Field label="Notes for the estimator" hint="Gate codes, dogs, HOA, anything we should know.">
              <textarea className={`${controlClass} min-h-24 py-3`} value={lead.notes} onChange={(event) => onLead({ notes: event.target.value })} />
            </Field>
            <label className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
              Company website
              <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} />
            </label>
            {submitError ? <Note tone="warn">{submitError}</Note> : null}
            <button
              type="submit"
              disabled={sending}
              className="hidden min-h-12 w-full rounded-xl bg-copper text-base font-semibold text-white disabled:opacity-60 lg:inline-flex lg:items-center lg:justify-center"
            >
              {sending ? "Sending…" : demo ? "Preview Service Fusion payload" : "Send quote to Turn 2"}
            </button>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold" onClick={() => void copy(buildSmsSummary(quote, lead.name), "SMS copied")}>
            Copy SMS summary
          </button>
          <button type="button" className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold" onClick={() => window.print()}>
            Print / Save quote
          </button>
          <button type="button" className="min-h-11 rounded-xl px-3 text-sm font-semibold text-muted" onClick={onRestart}>
            Start over
          </button>
          {copied ? <span className="self-center text-sm text-good">{copied}</span> : null}
        </div>
      </form>

      {demo && showPayload ? (
        <section id="sf-payload" className="no-print mt-6 rounded-3xl border border-line bg-navy p-4 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl">Service Fusion payload</h2>
              <p className="mt-1 text-sm leading-relaxed text-white/70">
                OAuth stays on the server. customer_name is the homeowner until Service Fusion returns an id.
              </p>
            </div>
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-xl bg-white px-3 text-sm font-semibold text-navy"
              onClick={() => void copy(JSON.stringify(preview, null, 2), "Payload copied")}
            >
              Copy JSON
            </button>
          </div>
          <pre className="mt-4 max-h-96 overflow-auto text-xs leading-relaxed text-white/90">{JSON.stringify(preview, null, 2)}</pre>
        </section>
      ) : null}
    </div>
  )
}

function Row({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 text-sm ${accent ? "font-semibold text-good" : ""}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}
