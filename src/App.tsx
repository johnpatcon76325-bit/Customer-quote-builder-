import { useEffect, useMemo, useState } from "react"
import { QuoteView } from "./components/QuoteView.tsx"
import { StepCustomer, StepHome, StepLoads, StepPackage, StepPhotos, StepSite, type SlotPhoto } from "./components/steps.tsx"
import { COMPANY, LICENSE } from "./lib/catalog.ts"
import { cleanState, firstCustomerError, firstCustomerErrorKey, formatPhone, formatZip, validateCustomer, type LeadErrors } from "./lib/lead.ts"
import { formatMoney } from "./lib/money.ts"
import { buildQuote } from "./lib/quote.ts"
import { clearSession, loadSession, saveSession } from "./lib/storage.ts"
import { QUOTE_STEP, WIZARD_LABELS, emptyAnswers, emptyLead, type Answers, type Lead } from "./lib/types.ts"

function stickyDetail(quote: ReturnType<typeof buildQuote>, answers: Answers, step: number): string {
  if (!answers.sqft) return step === 0 ? "Your details start the estimate" : "Answer the home size to start"
  if (quote.portable) return answers.portableAmps === 30 ? "30A portable interlock" : "50A portable interlock"
  if (quote.active) {
    const brand = quote.active.brand === "kohler" ? "Kohler" : "Generac"
    const cooling = quote.active.cooling === "liquid" ? " liquid-cooled" : ""
    return `${quote.active.unitKw} kW ${brand}${cooling}`
  }
  return "Estimate updating"
}

function missing(step: number, answers: Answers): string {
  if (step === 1) {
    if (!answers.sqft) return "Choose a home size."
    if (!answers.serviceAmps) return "Choose the main service."
    if (!answers.panelLocation) return "Choose where the panel is."
    if (!answers.municipality) return "Choose the municipality."
  }
  if (step === 2 && !answers.acCount) return "Choose how many A/C or heat pump units."
  if (step === 3) {
    if (!answers.fuel) return "Choose natural gas or propane."
    if (!answers.gasDistance) return "Choose the gas distance."
    if (!answers.electricalRun) return "Choose the electrical run."
    if (!answers.trenching) return "Choose trenching."
    if (!answers.meterUpgrade) return "Tell us about the gas meter."
    if (!answers.pad) return "Choose a pad."
  }
  return ""
}

export default function App() {
  const stored = useMemo(() => loadSession(), [])
  const [step, setStep] = useState(stored?.step ?? 0)
  const [maxStep, setMaxStep] = useState(stored?.maxStep ?? 0)
  const [answers, setAnswers] = useState<Answers>(stored?.answers ?? emptyAnswers())
  const [lead, setLead] = useState<Lead>(stored?.lead ?? emptyLead())
  const [photos, setPhotos] = useState<Partial<Record<string, SlotPhoto>>>({})
  const [hint, setHint] = useState("")
  const [customerErrors, setCustomerErrors] = useState<LeadErrors>({})
  const [returnToQuote, setReturnToQuote] = useState(false)
  const quote = useMemo(() => buildQuote(answers), [answers])
  const endpoint = import.meta.env.VITE_QUOTE_API_URL?.trim() ?? ""
  const onQuote = step >= QUOTE_STEP

  useEffect(() => {
    saveSession({ step, maxStep, answers, lead })
  }, [step, maxStep, answers, lead])

  function patch(partial: Partial<Answers>) {
    setHint("")
    setAnswers((current) => ({ ...current, ...partial }))
  }

  function patchLead(partial: Partial<Lead>) {
    setHint("")
    setLead((current) => {
      const next = { ...current, ...partial }
      if (partial.phone !== undefined) next.phone = formatPhone(partial.phone)
      if (partial.state !== undefined) next.state = cleanState(partial.state)
      if (partial.zip !== undefined) next.zip = formatZip(partial.zip)
      return next
    })
    setCustomerErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(partial) as Array<keyof Lead>) delete next[key as keyof LeadErrors]
      return next
    })
  }

  function go(next: number) {
    setHint("")
    setStep(next)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function revealCustomerErrors(errors: LeadErrors) {
    setCustomerErrors(errors)
    const key = firstCustomerErrorKey(errors)
    setHint(key ? (errors[key] ?? "") : "")
    if (!key) return
    window.setTimeout(() => {
      const node = document.getElementById(`customer-${key}`)
      if (node instanceof HTMLInputElement) {
        node.scrollIntoView({ behavior: "smooth", block: "center" })
        node.focus()
      }
    }, 0)
  }

  function forward() {
    if (onQuote) return
    if (step === 0) {
      const errors = validateCustomer(lead)
      if (firstCustomerError(errors)) {
        revealCustomerErrors(errors)
        return
      }
      setCustomerErrors({})
      if (returnToQuote) {
        setReturnToQuote(false)
        go(QUOTE_STEP)
        return
      }
    }
    if (step === WIZARD_LABELS.length - 1) {
      const errors = validateCustomer(lead)
      if (firstCustomerError(errors)) {
        setReturnToQuote(false)
        go(0)
        revealCustomerErrors(errors)
        return
      }
      setAnswers((current) => (current.brand ? current : { ...current, brand: "kohler" }))
      setMaxStep(QUOTE_STEP)
      go(QUOTE_STEP)
      return
    }
    const problem = missing(step, answers)
    if (problem) {
      setHint(problem)
      return
    }
    const next = step + 1
    setMaxStep((current) => Math.max(current, next))
    go(next)
  }

  function editCustomer() {
    setReturnToQuote(true)
    const errors = validateCustomer(lead)
    go(0)
    if (firstCustomerError(errors)) revealCustomerErrors(errors)
    else {
      setCustomerErrors({})
      setHint("")
    }
  }

  function restart() {
    clearSession()
    setAnswers(emptyAnswers())
    setLead(emptyLead())
    setPhotos({})
    setMaxStep(0)
    setHint("")
    setCustomerErrors({})
    setReturnToQuote(false)
    go(0)
  }

  const totalLabel = answers.sqft ? formatMoney(quote.totalCents) : "—"
  const totalDetail = stickyDetail(quote, answers, step)
  const primaryLabel = returnToQuote && step === 0 ? "Save" : step === WIZARD_LABELS.length - 1 ? "See quote" : "Continue"

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-20 bg-navy text-white">
        <div className={`mx-auto flex items-center justify-between gap-3 px-4 py-3 ${onQuote ? "max-w-3xl" : "max-w-xl"}`}>
          <div>
            <p className="font-serif text-xl leading-none">{COMPANY}</p>
            <p className="mt-1 text-xs text-white/70">Virtual Generator Quote</p>
          </div>
          <p className="text-right text-[11px] leading-tight text-white/70">
            NC Lic.
            <br />
            #34860
          </p>
        </div>
        {!onQuote ? (
          <div className="mx-auto flex max-w-xl items-stretch justify-between px-2 pb-2">
            {WIZARD_LABELS.map((label, index) => {
              const open = index <= maxStep
              return (
                <button
                  key={label}
                  type="button"
                  disabled={!open}
                  onClick={() => open && go(index)}
                  className={`min-h-11 rounded-lg px-1 text-[11px] font-semibold tracking-tight ${
                    index === step ? "bg-white text-navy" : open ? "text-white" : "text-white/35"
                  }`}
                >
                  {label}
                </button>
              )
            })}
          </div>
        ) : null}
      </header>

      <main className={`mx-auto px-4 pt-5 ${onQuote ? "max-w-3xl pb-44" : "max-w-xl pb-36"}`}>
        {step === 0 ? <StepCustomer lead={lead} errors={customerErrors} onChange={patchLead} onContinue={forward} /> : null}
        {step === 1 ? <StepHome answers={answers} onChange={patch} /> : null}
        {step === 2 ? <StepLoads answers={answers} onChange={patch} quote={quote} /> : null}
        {step === 3 ? <StepSite answers={answers} onChange={patch} /> : null}
        {step === 4 ? (
          <StepPhotos
            photos={photos}
            onPhoto={(id, photo) => setPhotos((current) => ({ ...current, [id]: photo }))}
            onClear={(id) =>
              setPhotos((current) => {
                const next = { ...current }
                delete next[id]
                return next
              })
            }
          />
        ) : null}
        {step === 5 ? <StepPackage answers={answers} onChange={patch} quote={quote} /> : null}
        {onQuote ? (
          <QuoteView
            quote={quote}
            answers={answers}
            lead={lead}
            onLead={(partial) => patchLead(partial)}
            photos={photos}
            endpoint={endpoint}
            onRestart={restart}
            onEditCustomer={editCustomer}
          />
        ) : (
          <p className="mt-8 text-center text-xs text-muted">{LICENSE}</p>
        )}
      </main>

      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur">
        <div className={`mx-auto flex items-center gap-3 px-4 pt-3 ${onQuote ? "max-w-3xl pb-2 lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]" : "max-w-xl pb-[max(0.75rem,env(safe-area-inset-bottom))]"}`}>
          <div className="min-w-0 flex-1">
            <p className="font-serif text-2xl leading-none tabular-nums">{totalLabel}</p>
            <p className="truncate text-xs text-muted">{onQuote ? "Estimated total" : totalDetail}</p>
            {hint ? <p className="text-xs font-medium text-copper-dark">{hint}</p> : null}
          </div>
          {step > 0 || returnToQuote ? (
            <button
              type="button"
              className="min-h-12 shrink-0 rounded-xl px-3 text-sm font-semibold"
              onClick={() => {
                if (returnToQuote && step === 0) {
                  setReturnToQuote(false)
                  go(QUOTE_STEP)
                  return
                }
                go(step - 1)
              }}
            >
              Back
            </button>
          ) : null}
          {onQuote ? null : (
            <button type="button" className="min-h-12 shrink-0 rounded-xl bg-copper px-4 text-sm font-semibold text-white" onClick={forward}>
              {primaryLabel}
            </button>
          )}
        </div>
        {onQuote ? (
          <div className="mx-auto max-w-3xl px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
            <button type="submit" form="lead-form" className="min-h-12 w-full rounded-xl bg-copper text-sm font-semibold text-white">
              {endpoint ? "Send quote" : "Preview payload"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
