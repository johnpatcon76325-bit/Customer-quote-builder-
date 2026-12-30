import { useEffect, useMemo, useRef, useState } from "react"
import { Backdrop } from "./components/Backdrop.tsx"
import { Logo } from "./components/Logo.tsx"
import { QuoteView } from "./components/QuoteView.tsx"
import { ShareAppMenu } from "./components/ShareAppMenu.tsx"
import { Splash } from "./components/Splash.tsx"
import { StepCustomer, StepHome, StepLoads, StepPackage, StepPhotos, StepSite, type SlotPhoto } from "./components/steps.tsx"
import { TakeoffSheet } from "./components/TakeoffSheet.tsx"
import { ThankYou } from "./components/ThankYou.tsx"
import { consumeFreshStart } from "./lib/app-share.ts"
import { cleanState, firstCustomerError, firstCustomerErrorKey, formatPhone, formatZip, validateCustomer, type LeadErrors } from "./lib/lead.ts"
import { formatPriceRange } from "./lib/range.ts"
import { buildQuote } from "./lib/quote.ts"
import { clearSession, loadSession, saveSession } from "./lib/storage.ts"
import { clearTakeoffChecks } from "./lib/takeoff.ts"
import { QUOTE_STEP, WIZARD_LABELS, emptyAnswers, emptyLead, type Answers, type Lead } from "./lib/types.ts"

type Screen = "splash" | "wizard" | "quote" | "thanks" | "takeoff"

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

function bootSession() {
  if (typeof window === "undefined") return loadSession()
  const start = consumeFreshStart(window.location.search, window.location.pathname, window.location.hash)
  if (start.fresh) {
    clearSession()
    window.history.replaceState({}, "", start.nextUrl)
    return null
  }
  return loadSession()
}

export default function App() {
  const stored = useMemo(() => bootSession(), [])
  const [screen, setScreen] = useState<Screen>(stored && (stored.step > 0 || stored.maxStep > 0) ? (stored.step >= QUOTE_STEP ? "quote" : "wizard") : "splash")
  const [step, setStep] = useState(stored?.step && stored.step < QUOTE_STEP ? stored.step : 0)
  const [maxStep, setMaxStep] = useState(stored?.maxStep ?? 0)
  const [answers, setAnswers] = useState<Answers>(stored?.answers ?? emptyAnswers())
  const [lead, setLead] = useState<Lead>(stored?.lead ?? emptyLead())
  const [photos, setPhotos] = useState<Partial<Record<string, SlotPhoto>>>({})
  const [hint, setHint] = useState("")
  const [customerErrors, setCustomerErrors] = useState<LeadErrors>({})
  const [returnToQuote, setReturnToQuote] = useState(false)
  const [demoThanks, setDemoThanks] = useState(false)
  const [webhookFailed, setWebhookFailed] = useState(false)
  const [takeoffFrom, setTakeoffFrom] = useState<"quote" | "thanks">("quote")
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const draftEpoch = useRef(0)
  const quote = useMemo(() => buildQuote(answers), [answers])
  const endpoint = import.meta.env.VITE_QUOTE_API_URL?.trim() ?? ""

  function invalidateDraft() {
    draftEpoch.current += 1
  }

  useEffect(() => {
    const persistedStep = screen === "quote" || screen === "thanks" || screen === "takeoff" ? QUOTE_STEP : step
    saveSession({ step: persistedStep, maxStep: Math.max(maxStep, persistedStep), answers, lead })
  }, [screen, step, maxStep, answers, lead])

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
      const field = document.getElementById(`customer-field-${key}`)
      const node = document.getElementById(`customer-${key}`)
      const target = field ?? node
      target?.scrollIntoView({ behavior: "smooth", block: "nearest" })
      if (node instanceof HTMLInputElement) node.focus()
    }, 50)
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
    if (submitting) return
    invalidateDraft()
    setSubmitted(false)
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
    invalidateDraft()
    clearSession()
    clearTakeoffChecks()
    setAnswers(emptyAnswers())
    setLead(emptyLead())
    setPhotos({})
    setMaxStep(0)
    setHint("")
    setCustomerErrors({})
    setReturnToQuote(false)
    setDemoThanks(false)
    setWebhookFailed(false)
    setTakeoffFrom("quote")
    setSubmitting(false)
    setSubmitted(false)
    setStep(0)
    setScreen("splash")
  }

  const primaryLabel = returnToQuote && step === 0 ? "Save" : step === WIZARD_LABELS.length - 1 ? "See quote" : "Continue"
  const showWizardChrome = screen === "wizard"

  return (
    <div className="relative min-h-dvh overflow-x-hidden text-white">
      <Backdrop />

      <div className="relative z-20 mx-auto w-full max-w-lg px-3 pt-3 lg:max-w-2xl">
        <header className="glass-header no-print rounded-[28px] px-3 pb-3 pt-2 sm:px-4">
          <div className="flex min-h-[51px] items-center justify-between gap-2">
            <Logo className="h-[44px] w-[108px] shrink-0 object-contain object-left sm:h-[51px] sm:w-[125px]" />
            <p className="min-w-0 flex-1 text-right text-[11px] leading-snug text-[#ddd] sm:text-xs">
              Virtual
              <br />
              Generator Quote
            </p>
            <ShareAppMenu />
          </div>
          {showWizardChrome ? (
            <div className="pt-1">
              <div className="mb-2 flex justify-between gap-2 text-xs text-[#ddd]">
                <span>
                  Step {step + 1} of {WIZARD_LABELS.length}
                </span>
                <span className="truncate">{WIZARD_LABELS[step]}</span>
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

      {screen === "splash" ? <Splash onStart={() => setScreen("wizard")} /> : null}

      {screen !== "splash" ? (
        <main
          className={`relative z-10 mx-auto w-full min-w-0 max-w-lg overflow-x-hidden px-5 pt-6 lg:max-w-2xl ${screen === "wizard" ? "step-enter wizard-clearance" : "step-enter pb-16"}`}
          key={`${screen}-${step}`}
        >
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
              onChangePackage={() => {
                invalidateDraft()
                go(5)
              }}
              onTakeoff={() => {
                if (submitting) return
                setTakeoffFrom("quote")
                setScreen("takeoff")
              }}
              submitEpoch={draftEpoch.current}
              submitting={submitting}
              submitted={submitted}
              onSubmitting={setSubmitting}
              onSent={(result, epoch) => {
                setSubmitting(false)
                if (epoch !== draftEpoch.current) return
                setSubmitted(true)
                setDemoThanks(!endpoint)
                setWebhookFailed(result?.webhook === "failed")
                setScreen("thanks")
              }}
            />
          ) : null}
          {screen === "thanks" ? (
            <ThankYou
              lead={lead}
              quote={quote}
              demo={demoThanks || !endpoint}
              webhookFailed={webhookFailed}
              onTakeoff={() => {
                setTakeoffFrom("thanks")
                setScreen("takeoff")
              }}
              onRestart={restart}
            />
          ) : null}
          {screen === "takeoff" ? (
            <TakeoffSheet answers={answers} quote={quote} lead={lead} onBack={() => setScreen(takeoffFrom)} />
          ) : null}
        </main>
      ) : null}

      {screen === "wizard" ? (
        <footer className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black via-black/90 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8">
          <div className="pointer-events-auto mx-auto flex w-full max-w-lg items-center gap-2.5 lg:max-w-2xl">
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
          {hint ? <p className="pointer-events-auto mx-auto mt-2 max-w-lg text-center text-sm font-medium text-[#ff8a8e]">{hint}</p> : null}
          {answers.sqft ? <p className="sr-only">Current range {formatPriceRange(quote.totalCents)}</p> : null}
        </footer>
      ) : null}
    </div>
  )
}
