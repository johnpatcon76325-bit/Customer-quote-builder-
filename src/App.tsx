import { useEffect, useMemo, useState } from "react"
import { Backdrop } from "./components/Backdrop.tsx"
import { Logo } from "./components/Logo.tsx"
import { QuoteView } from "./components/QuoteView.tsx"
import { Splash } from "./components/Splash.tsx"
import { StepCustomer, StepHome, StepLoads, StepPackage, StepPhotos, StepSite, type SlotPhoto } from "./components/steps.tsx"
import { OperatorHome } from "./components/OperatorHome.tsx"
import { TakeoffSheet } from "./components/TakeoffSheet.tsx"
import { ThankYou } from "./components/ThankYou.tsx"
import { cleanState, firstCustomerError, firstCustomerErrorKey, formatPhone, formatZip, validateCustomer, type LeadErrors } from "./lib/lead.ts"
import { formatPriceRange } from "./lib/range.ts"
import { buildQuote } from "./lib/quote.ts"
import type { Entry } from "./lib/route.ts"
import { clearSession, loadSession, OPERATOR_SESSION_KEY, saveSession } from "./lib/storage.ts"
import { QUOTE_STEP, WIZARD_LABELS, emptyAnswers, emptyLead, type Answers, type Lead } from "./lib/types.ts"

type Screen = "splash" | "operator" | "wizard" | "quote" | "thanks" | "takeoff"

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

export default function App({ entry }: { entry: Entry }) {
  const operator = entry === "operator"
  const sessionKey = operator ? OPERATOR_SESSION_KEY : undefined
  const stored = useMemo(() => loadSession(sessionKey), [sessionKey])
  const [screen, setScreen] = useState<Screen>(
    stored && (stored.step > 0 || stored.maxStep > 0)
      ? stored.step >= QUOTE_STEP
        ? "quote"
        : "wizard"
      : operator
        ? "operator"
        : "splash",
  )
  const [step, setStep] = useState(stored?.step && stored.step < QUOTE_STEP ? stored.step : 0)
  const [maxStep, setMaxStep] = useState(stored?.maxStep ?? 0)
  const [answers, setAnswers] = useState<Answers>(stored?.answers ?? emptyAnswers())
  const [lead, setLead] = useState<Lead>(stored?.lead ?? emptyLead())
  const [photos, setPhotos] = useState<Partial<Record<string, SlotPhoto>>>({})
  const [hint, setHint] = useState("")
  const [customerErrors, setCustomerErrors] = useState<LeadErrors>({})
  const [returnToQuote, setReturnToQuote] = useState(false)
  const [demoThanks, setDemoThanks] = useState(false)
  const quote = useMemo(() => buildQuote(answers), [answers])
  const endpoint = import.meta.env.VITE_QUOTE_API_URL?.trim() ?? ""

  useEffect(() => {
    const persistedStep = screen === "quote" || screen === "thanks" || screen === "takeoff" ? QUOTE_STEP : step
    if (screen === "operator" || screen === "splash") return
    if (screen === "takeoff" && maxStep < QUOTE_STEP) return
    saveSession({ step: persistedStep, maxStep: Math.max(maxStep, persistedStep), answers, lead }, sessionKey)
  }, [screen, step, maxStep, answers, lead, sessionKey])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen, step])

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
    setScreen("wizard")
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
    if (step === 0) {
      const errors = validateCustomer(lead)
      if (firstCustomerError(errors)) {
        revealCustomerErrors(errors)
        return
      }
      setCustomerErrors({})
      if (returnToQuote) {
        setReturnToQuote(false)
        setScreen("quote")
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
      setScreen("quote")
      window.scrollTo({ top: 0, behavior: "smooth" })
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
    clearSession(sessionKey)
    setAnswers(emptyAnswers())
    setLead(emptyLead())
    setPhotos({})
    setMaxStep(0)
    setHint("")
    setCustomerErrors({})
    setReturnToQuote(false)
    setDemoThanks(false)
    setStep(0)
    setScreen(operator ? "operator" : "splash")
  }

  const primaryLabel = returnToQuote && step === 0 ? "Save" : step === WIZARD_LABELS.length - 1 ? "See quote" : "Continue"
  const showWizardChrome = screen === "wizard"
  const showHeader = screen !== "splash" && screen !== "operator"

  return (
    <div className="relative min-h-dvh text-white">
      <Backdrop />
      {screen === "splash" ? <Splash onStart={() => setScreen("wizard")} /> : null}
      {screen === "operator" ? (
        <OperatorHome
          onStartQuote={() => setScreen("wizard")}
          onTakeoff={() => setScreen("takeoff")}
        />
      ) : null}

      {showHeader ? (
        <div className="relative z-10 mx-auto w-full max-w-lg px-3 pt-3 lg:max-w-2xl">
          <header className="glass-header no-print rounded-[28px] px-4 pb-3 pt-2">
            <div className="flex h-[51px] items-center justify-between gap-3">
              <Logo className="h-[51px] w-[125px] object-contain object-left" />
              <p className="text-right text-xs leading-snug text-[#ddd]">
                Virtual
                <br />
                Generator Quote
              </p>
            </div>
            {showWizardChrome ? (
              <div className="pt-1">
                <div className="mb-2 flex justify-between text-xs text-[#ddd]">
                  <span>
                    Step {step + 1} of {WIZARD_LABELS.length}
                  </span>
                  <span>{WIZARD_LABELS[step]}</span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {WIZARD_LABELS.map((label, index) => (
                    <button
                      key={label}
                      type="button"
                      disabled={index > maxStep}
                      aria-label={label}
                      onClick={() => index <= maxStep && go(index)}
                      className={`h-1 rounded-full ${index <= step ? "bg-[#df2027]" : "bg-[#444]"}`}
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </header>
        </div>
      ) : null}

      {screen !== "splash" ? (
        <main className={`relative z-10 mx-auto w-full max-w-lg px-5 pb-36 pt-6 lg:max-w-2xl ${screen === "wizard" ? "step-enter" : "step-enter"}`} key={`${screen}-${step}`}>
          {screen === "wizard" && step === 0 ? <StepCustomer lead={lead} errors={customerErrors} onChange={patchLead} onContinue={forward} /> : null}
          {screen === "wizard" && step === 1 ? <StepHome answers={answers} onChange={patch} /> : null}
          {screen === "wizard" && step === 2 ? <StepLoads answers={answers} onChange={patch} quote={quote} /> : null}
          {screen === "wizard" && step === 3 ? <StepSite answers={answers} onChange={patch} /> : null}
          {screen === "wizard" && step === 4 ? (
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
          {screen === "wizard" && step === 5 ? <StepPackage answers={answers} onChange={patch} quote={quote} /> : null}
          {screen === "quote" ? (
            <QuoteView
              quote={quote}
              answers={answers}
              lead={lead}
              onLead={patchLead}
              photos={photos}
              endpoint={endpoint}
              onRestart={restart}
              onEditCustomer={editCustomer}
              onChangePackage={() => go(5)}
              onTakeoff={() => setScreen("takeoff")}
              showTechTools={operator}
              onSent={() => {
                setDemoThanks(!endpoint)
                setScreen("thanks")
              }}
            />
          ) : null}
          {screen === "thanks" ? (
            <ThankYou
              lead={lead}
              quote={quote}
              demo={demoThanks || !endpoint}
              onTakeoff={operator ? () => setScreen("takeoff") : undefined}
              onRestart={restart}
            />
          ) : null}
          {screen === "takeoff" && operator ? (
            <TakeoffSheet
              answers={answers}
              quote={quote}
              lead={lead}
              onBack={() => setScreen(maxStep >= QUOTE_STEP ? "quote" : "operator")}
            />
          ) : null}
        </main>
      ) : null}

      {screen === "wizard" ? (
        <footer className="no-print fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black via-black/85 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8">
          <div className="mx-auto flex w-full max-w-lg items-center gap-2.5 lg:max-w-2xl">
            {step > 0 || returnToQuote ? (
              <button
                type="button"
                aria-label="Back"
                className="glass grid size-14 shrink-0 place-items-center rounded-full text-xl"
                onClick={() => {
                  if (returnToQuote && step === 0) {
                    setReturnToQuote(false)
                    setScreen("quote")
                    return
                  }
                  go(step - 1)
                }}
              >
                ←
              </button>
            ) : null}
            <button
              type="button"
              className="btn-primary flex min-h-14 flex-1 items-center justify-center gap-2 rounded-full text-base font-bold shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
              onClick={forward}
            >
              {primaryLabel}
              <span aria-hidden="true">→</span>
            </button>
          </div>
          {hint ? <p className="mx-auto mt-2 max-w-lg text-center text-sm font-medium text-[#ff8a8e]">{hint}</p> : null}
          {answers.sqft ? <p className="sr-only">Current range {formatPriceRange(quote.totalCents)}</p> : null}
        </footer>
      ) : null}
    </div>
  )
}
