import { useMemo, useState } from "react"
import { formatServiceAddress } from "../lib/lead.ts"
import {
  buildTakeoff,
  buildTakeoffMessage,
  reconcileTakeoffChecks,
  remainingPullList,
  TAKEOFF_CHECK_KEY,
  TAKEOFF_RULE_TAG,
  takeoffCheckSnapshot,
  type TakeoffCheckRecord,
} from "../lib/takeoff.ts"
import { techEmailHref, techSmsHref } from "../lib/share.ts"
import type { Quote } from "../lib/quote.ts"
import type { Answers, Lead } from "../lib/types.ts"

function loadChecks(lines: ReturnType<typeof buildTakeoff>["lines"]): Set<string> {
  try {
    const raw = localStorage.getItem(TAKEOFF_CHECK_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as Record<string, TakeoffCheckRecord>
    return reconcileTakeoffChecks(lines, parsed && typeof parsed === "object" ? parsed : null)
  } catch {
    return new Set()
  }
}

export function TakeoffSheet({
  answers,
  quote,
  lead,
  onBack,
}: {
  answers: Answers
  quote: Quote
  lead: Lead
  onBack: () => void
}) {
  const sheet = useMemo(() => buildTakeoff(answers, quote), [answers, quote])
  const [onTruck, setOnTruck] = useState<Set<string>>(() => loadChecks(sheet.lines))
  const remaining = remainingPullList(sheet.lines, onTruck)
  const address = formatServiceAddress(lead)
  const message = buildTakeoffMessage(sheet, onTruck, address)

  function toggle(id: string) {
    setOnTruck((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      try {
        localStorage.setItem(TAKEOFF_CHECK_KEY, JSON.stringify(takeoffCheckSnapshot(sheet.lines, next)))
      } catch {
        // Private mode can refuse storage.
      }
      return next
    })
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Turn 2 tech takeoff", text: message })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
        // Fall through to SMS if sharing is unavailable.
      }
    }
    window.location.href = techSmsHref(message)
  }

  const groups = [...new Set(sheet.lines.map((entry) => entry.group))]

  return (
    <div className="print-sheet min-w-0 overflow-x-hidden pb-8">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[30px] font-bold tracking-[-0.04em]">Tech takeoff</h1>
          <p className="mt-2 break-words text-sm text-[#ddd]">{address || "Service address from Step 1"}</p>
        </div>
        <button type="button" className="no-print min-h-11 shrink-0 text-sm underline underline-offset-4" onClick={onBack}>
          Back
        </button>
      </div>

      <div className="glass mt-5 rounded-[26px] p-4">
        <p className="text-sm text-[#ddd]">Job inputs</p>
        <dl className="mt-3 space-y-2 text-sm">
          <InputRow label="Generator size" value={sheet.generatorKw ? `${sheet.generatorKw} kW · ${sheet.generatorLabel}` : sheet.generatorLabel} />
          <InputRow label="ATS amperage" value={sheet.atsLabel} />
          <InputRow
            label="Generator breaker"
            value={sheet.generatorBreakerAmps ? `${sheet.generatorBreakerAmps}A` : "Not used on a portable interlock"}
          />
          <InputRow label="Distance from panel" value={`${sheet.panelDistanceLabel} · ${sheet.panelDistanceFt} ft`} />
        </dl>
        <ul className="mt-3 space-y-1 text-sm text-[#ddd]">
          {sheet.siteSummary.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-[#ddd]">Every quantity is a {TAKEOFF_RULE_TAG}.</p>
      </div>

      <div className="glass mt-4 rounded-[26px] p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold">Pull list</h2>
          <p className="text-sm text-[#ddd]">
            {remaining.length} left · {onTruck.size} on truck
          </p>
        </div>
        {remaining.length === 0 ? (
          <p className="mt-3 text-sm">Nothing left to pull. The truck is loaded.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {remaining.map((entry) => (
              <li key={entry.id} className="flex justify-between gap-3 text-sm">
                <span>{entry.name}</span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {entry.quantity} {entry.unit}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {groups.map((group) => (
        <section key={group} className="mt-5">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-[0.12em] text-[#ddd]">{group}</h2>
          <div className="space-y-3">
            {sheet.lines
              .filter((entry) => entry.group === group)
              .map((entry) => {
                const checked = onTruck.has(entry.id)
                return (
                  <label
                    key={entry.id}
                    className={`glass flex min-h-[72px] cursor-pointer items-start gap-3 rounded-[22px] p-4 ${checked ? "opacity-60" : ""}`}
                  >
                    <input
                      type="checkbox"
                      className="mt-1 size-9 shrink-0 accent-[#df2027]"
                      checked={checked}
                      onChange={() => toggle(entry.id)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-bold leading-snug">{entry.name}</span>
                        <span className="shrink-0 font-semibold tabular-nums">
                          {entry.quantity} {entry.unit}
                        </span>
                      </span>
                      <span className="mt-1 block text-sm text-[#ddd]">{entry.detail}</span>
                      <span className="mt-1 block text-xs text-[#bbb]">{entry.rule}</span>
                      <span className="mt-2 block text-sm font-semibold">already on truck</span>
                    </span>
                  </label>
                )
              })}
          </div>
        </section>
      ))}

      <div className="no-print mt-6 grid grid-cols-2 gap-3">
        <a href={techSmsHref(message)} className="glass flex min-h-13 items-center justify-center rounded-full text-sm font-semibold">
          Text takeoff
        </a>
        <button type="button" className="glass flex min-h-13 items-center justify-center rounded-full text-sm font-semibold" onClick={() => void share()}>
          Share sheet
        </button>
        <a href={techEmailHref("Turn 2 tech takeoff", message)} className="glass flex min-h-13 items-center justify-center rounded-full text-sm font-semibold">
          Email takeoff
        </a>
        <button type="button" className="glass flex min-h-13 items-center justify-center rounded-full text-sm font-semibold" onClick={() => window.print()}>
          Print takeoff
        </button>
      </div>
    </div>
  )
}

function InputRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 justify-between gap-3">
      <dt className="shrink-0 text-[#ddd]">{label}</dt>
      <dd className="min-w-0 break-words text-right">{value}</dd>
    </div>
  )
}
