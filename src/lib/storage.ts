import { emptyAnswers, emptyLead, type Answers, type Lead } from "./types.ts"

const KEY = "turn2-quote-v1"

export interface SessionState {
  step: number
  maxStep: number
  answers: Answers
  lead: Lead
}

export function loadSession(): SessionState | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SessionState>
    return {
      step: typeof parsed.step === "number" ? parsed.step : 0,
      maxStep: typeof parsed.maxStep === "number" ? parsed.maxStep : 0,
      answers: { ...emptyAnswers(), ...parsed.answers },
      lead: { ...emptyLead(), ...parsed.lead },
    }
  } catch {
    return null
  }
}

export function saveSession(state: SessionState): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Private mode can refuse storage. The quote still works in memory.
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Ignore.
  }
}
