import { canonicalizeLead, customerReady } from "./lead.ts"
import { emptyAnswers, QUOTE_STEP, type Answers, type Lead } from "./types.ts"

const KEY = "turn2-quote-v1"
export const OPERATOR_SESSION_KEY = "turn2-quote-operator-v1"

export interface SessionState {
  step: number
  maxStep: number
  answers: Answers
  lead: Lead
}

export function normalizeStoredSession(
  parsed:
    | {
        step?: number
        maxStep?: number
        answers?: Partial<Answers>
        lead?: Partial<Lead> & { name?: string }
      }
    | null
    | undefined,
): SessionState {
  const rawLead = parsed?.lead
  const legacy = rawLead != null && !("firstName" in rawLead)
  let step = typeof parsed?.step === "number" ? parsed.step : 0
  let maxStep = typeof parsed?.maxStep === "number" ? parsed.maxStep : 0
  const lead = canonicalizeLead(rawLead)
  if (legacy) {
    step += 1
    maxStep += 1
    if (!customerReady(lead)) step = 0
  }
  return {
    step: clampStep(step),
    maxStep: clampStep(maxStep),
    answers: { ...emptyAnswers(), ...parsed?.answers },
    lead,
  }
}

function clampStep(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(QUOTE_STEP, Math.max(0, Math.trunc(value)))
}

export function loadSession(key = KEY): SessionState | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    return normalizeStoredSession(JSON.parse(raw) as Partial<SessionState>)
  } catch {
    return null
  }
}

export function saveSession(state: SessionState, key = KEY): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(state))
  } catch {
    // Private mode can refuse storage. The quote still works in memory.
  }
}

export function clearSession(key = KEY): void {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // Ignore.
  }
}
