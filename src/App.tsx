import { useEffect, useMemo, useState } from "react"
import { QuoteView } from "./components/QuoteView.tsx"
import { StepHome, StepLoads, StepPackage, StepPhotos, StepSite, type SlotPhoto } from "./components/steps.tsx"
import { COMPANY, LICENSE } from "./lib/catalog.ts"
import { formatMoney } from "./lib/money.ts"
import { buildQuote } from "./lib/quote.ts"
import { clearSession, loadSession, saveSession } from "./lib/storage.ts"
import { emptyAnswers, emptyLead, type Answers, type Lead } from "./lib/types.ts"

const STEP_LABELS = ["Home", "Loads", "Site", "Photos", "Package"]

function stickyDetail(quote: ReturnType<typeof buildQuote>, answers: Answers): string {
  if (!answers.sqft) return "Answer the home size to start"
  if (quote.portable) return answers.portableAmps === 30 ? "30A portable interlock" : "50A portable interlock"
  if (quote.active) {
    const brand = quote.active.brand === "kohler" ? "Kohler" : "Generac"
    const cooling = quote.active.cooling === "liquid" ? " liquid-cooled" : ""
    return `${quote.active.unitKw} kW ${brand}${cooling}`
  }
  return "Estimate updating"
}

function missing(step: number, answers: Answers): string {
  if (step === 0) {
    if (!answers.sqft) return "Choose a home size."
    if (!answers.serviceAmps) return "Choose the main service."
    if (!answers.panelLocation) return "Choose where the panel is."
    if (!answers.municipality) return "Choose the municipality."
  }
  if (step === 1 && !answers.acCount) return "Choose how many A/C or heat pump units."
  if (step === 2) {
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
  const quote = useMemo(() => buildQuote(answers), [answers])
  const endpoint = import.meta.env.VITE_QUOTE_API_URL?.trim() ?? ""
  const onQuote = step >= STEP_LABELS.length

  useEffect(() => {
    saveSession({ step, maxStep, answers, lead })
  }, [step, maxStep, answers, lead])

  function patch(partial: Partial<Answers>) {
    setHint("")
    setAnswers((current) => ({ ...current, ...partial }))
  }

  function go(next: number) {
    setHint("")
    setStep(next)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function forward() {
    if (onQuote) return
    if (step === STEP_LABELS.length - 1) {
      setAnswers((current) => (current.brand ? current : { ...current, brand: "kohler" }))
      setMaxStep(STEP_LABELS.length)
      go(STEP_LABELS.length)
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

  function restart() {
    clearSession()
    setAnswers(emptyAnswers())
    setLead(emptyLead())
    setPhotos({})
    setMaxStep(0)
    setHint("")
    go(0)
  }

  const totalLabel = answers.sqft ? formatMoney(quote.totalCents) : "—"
  const totalDetail = stickyDetail(quote, answers)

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
          <div className="mx-auto grid max-w-xl grid-cols-5 px-2 pb-2">
            {STEP_LABELS.map((label, index) => {
              const open = index <= maxStep
              return (
                <button
                  key={label}
                  type="button"
                  disabled={!open}
                  onClick={() => open && go(index)}
                  className={`min-h-11 rounded-lg text-[11px] font-semibold ${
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

      <main className={`mx-auto px-4 pt-5 pb-36 ${onQuote ? "max-w-3xl" : "max-w-xl"}`}>
        {step === 0 ? <StepHome answers={answers} onChange={patch} /> : null}
        {step === 1 ? <StepLoads answers={answers} onChange={patch} quote={quote} /> : null}
        {step === 2 ? <StepSite answers={answers} onChange={patch} /> : null}
        {step === 3 ? (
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
        {step === 4 ? <StepPackage answers={answers} onChange={patch} quote={quote} /> : null}
        {onQuote ? (
          <QuoteView
            quote={quote}
            answers={answers}
            lead={lead}
            onLead={(partial) => setLead((current) => ({ ...current, ...partial }))}
            photos={photos}
            endpoint={endpoint}
            onRestart={restart}
          />
        ) : (
          <p className="mt-8 text-center text-xs text-muted">{LICENSE}</p>
        )}
      </main>

      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur">
        <div className={`mx-auto flex items-center gap-3 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${onQuote ? "max-w-3xl" : "max-w-xl"}`}>
          <div className="min-w-0 flex-1">
            <p className="font-serif text-2xl leading-none tabular-nums">{totalLabel}</p>
            <p className="truncate text-xs text-muted">{onQuote ? "Estimated total" : totalDetail}</p>
            {hint ? <p className="text-xs font-medium text-copper-dark">{hint}</p> : null}
          </div>
          {step > 0 ? (
            <button type="button" className="min-h-12 rounded-xl px-3 text-sm font-semibold" onClick={() => go(step - 1)}>
              Back
            </button>
          ) : null}
          {onQuote ? (
            <button type="submit" form="lead-form" className="min-h-12 rounded-xl bg-copper px-4 text-sm font-semibold text-white lg:hidden">
              {endpoint ? "Send quote" : "Preview payload"}
            </button>
          ) : (
            <button type="button" className="min-h-12 rounded-xl bg-copper px-4 text-sm font-semibold text-white" onClick={forward}>
              {step === STEP_LABELS.length - 1 ? "See quote" : "Continue"}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
