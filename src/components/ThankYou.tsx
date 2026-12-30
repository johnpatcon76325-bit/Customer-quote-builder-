import { formatPriceRange } from "../lib/range.ts"
import { quoteModelLabel } from "../lib/share.ts"
import type { Quote } from "../lib/quote.ts"
import type { Lead } from "../lib/types.ts"

export function ThankYou({
  lead,
  quote,
  demo,
  webhookFailed = false,
  onTakeoff,
  onRestart,
}: {
  lead: Lead
  quote: Quote
  demo: boolean
  webhookFailed?: boolean
  onTakeoff: () => void
  onRestart: () => void
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-1 pb-4 text-center">
      <div className="mb-7 grid size-[76px] place-items-center rounded-full border border-[#ff454b] bg-[rgba(180,20,27,0.4)] shadow-[0_0_45px_rgba(237,28,36,0.35)]">
        <span className="text-3xl" aria-hidden="true">
          ✓
        </span>
      </div>
      <h1 className="text-[42px] font-bold leading-[1.05] tracking-[-0.04em]">Thank you, {lead.firstName || "there"}</h1>
      <p className="mt-4 text-[22px] leading-snug">A Turn 2 specialist will reach out.</p>
      <p className="mt-3 max-w-[300px] text-[15px] leading-relaxed text-[#ddd]">
        We'll review your information and photos before confirming your final price.
      </p>
      {demo ? (
        <p className="mt-3 max-w-[320px] text-sm text-[#ddd]">Preview mode: this quote was not posted to Service Fusion.</p>
      ) : null}
      {webhookFailed ? (
        <p className="mt-3 max-w-[320px] text-sm text-[#ffd0d2]">The estimate was saved. The text follow-up did not send.</p>
      ) : null}
      <div className="glass mt-8 w-full rounded-[26px] px-5 py-4 text-left">
        <Row label="Package" value={quoteModelLabel(quote)} />
        <Row label="Estimated range" value={formatPriceRange(quote.totalCents)} />
        <Row
          label="Service address"
          value={`${lead.street}\n${lead.city}, ${lead.state} ${lead.zip}`}
        />
      </div>
      <a
        href="tel:+19194439094"
        className="btn-primary mt-8 flex min-h-14 w-full items-center justify-center gap-2 rounded-full text-base font-bold"
      >
        Call 919-443-9094
      </a>
      <button type="button" className="mt-3 min-h-12 text-sm font-semibold underline underline-offset-4" onClick={onTakeoff}>
        Open tech takeoff
      </button>
      <button type="button" className="mt-1 min-h-11 text-sm text-[#ddd]" onClick={onRestart}>
        Start over
      </button>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-white/15 py-3 first:border-t-0 first:pt-0 last:pb-0">
      <span className="text-sm text-[#ddd]">{label}</span>
      <span className="whitespace-pre-line text-right text-sm">{value}</span>
    </div>
  )
}
