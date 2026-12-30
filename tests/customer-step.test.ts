import { describe, expect, it } from "vitest"
import {
  canonicalizeLead,
  customerReady,
  formatPhone,
  formatServiceAddress,
  formatZip,
  fullName,
  validateCustomer,
} from "../src/lib/lead.ts"
import { buildSmsSummary } from "../src/lib/sms.ts"
import { normalizeStoredSession } from "../src/lib/storage.ts"
import { QUOTE_STEP, emptyLead, type Lead } from "../src/lib/types.ts"
import { buildQuote } from "../src/lib/quote.ts"
import { answered } from "./helpers.ts"

function readyLead(overrides: Partial<Lead> = {}): Lead {
  return {
    ...emptyLead(),
    firstName: "Mary Anne",
    lastName: "Smith",
    phone: "(919) 555-0148",
    email: "mary@example.com",
    street: "14 Oak Lane",
    city: "Cary",
    state: "NC",
    zip: "27513",
    ...overrides,
  }
}

describe("Step 1 customer info", () => {
  it("formats a mobile number as it is typed, including a leading country code", () => {
    expect(formatPhone("")).toBe("")
    expect(formatPhone("919")).toBe("(919")
    expect(formatPhone("919555")).toBe("(919) 555")
    expect(formatPhone("9195550148")).toBe("(919) 555-0148")
    expect(formatPhone("(919) 555-0148")).toBe("(919) 555-0148")
    expect(formatPhone("919-555-0148")).toBe("(919) 555-0148")
    expect(formatPhone("+1 (919) 555-0148")).toBe("(919) 555-0148")
    expect(formatPhone("19195550148")).toBe("(919) 555-0148")
  })

  it("formats ZIP and ZIP+4", () => {
    expect(formatZip("27513")).toBe("27513")
    expect(formatZip("275131234")).toBe("27513-1234")
    expect(formatZip("27513-1234")).toBe("27513-1234")
  })

  it("requires every contact field before the home questions can start", () => {
    const errors = validateCustomer(emptyLead())
    expect(errors).toMatchObject({
      firstName: "Add your first name.",
      lastName: "Add your last name.",
      phone: "Use a 10-digit mobile number.",
      email: "Add a real email.",
      street: "Add the street address.",
      city: "Add the city.",
      zip: "Use a 5-digit ZIP.",
    })
    expect(errors.state).toBeUndefined()
    expect(customerReady(emptyLead())).toBe(false)
    expect(validateCustomer(readyLead({ phone: "919555014" })).phone).toBe("Use a 10-digit mobile number.")
    expect(validateCustomer(readyLead({ email: "mary@example" })).email).toBe("Add a real email.")
    expect(validateCustomer(readyLead({ state: "N" })).state).toBe("Use a 2-letter state.")
    expect(validateCustomer(readyLead({ state: "" })).state).toBe("Use a 2-letter state.")
    expect(validateCustomer(readyLead({ zip: "2751" })).zip).toBe("Use a 5-digit ZIP.")
    expect(validateCustomer(readyLead({ zip: "27513-1234" }))).toEqual({})
    expect(customerReady(readyLead())).toBe(true)
  })

  it("builds the full name and service address Service Fusion receives", () => {
    const lead = readyLead({ state: "sc" })
    expect(fullName(lead)).toBe("Mary Anne Smith")
    expect(formatServiceAddress(lead)).toBe("14 Oak Lane, Cary, SC 27513")
    expect(formatServiceAddress(readyLead())).toBe("14 Oak Lane, Cary, NC 27513")
    const canonical = canonicalizeLead({
      name: "Mary Anne Smith",
      phone: "9195550148",
      email: " mary@example.com ",
      street: "14 Oak Lane",
      city: "Cary",
      zip: "27513",
    })
    expect(canonical).toMatchObject({
      firstName: "Mary Anne",
      lastName: "Smith",
      phone: "(919) 555-0148",
      email: "mary@example.com",
      state: "NC",
      zip: "27513",
    })
    expect(customerReady(canonical)).toBe(true)
  })

  it("puts the step 1 contact block on the SMS summary", () => {
    const sms = buildSmsSummary(buildQuote(answered()), readyLead())
    expect(sms).toContain("Turn 2 Electric virtual generator quote for Mary Anne Smith")
    expect(sms).toContain("(919) 555-0148 · mary@example.com")
    expect(sms).toContain("14 Oak Lane, Cary, NC 27513")
    expect(sms).toContain("NC Electrical License #34860")
    expect(sms).toContain("Estimated price range:")
    expect(sms).not.toContain("Estimated total")
  })

  it("moves a saved pre-contact session onto the new first step when details are missing", () => {
    const incomplete = normalizeStoredSession({
      step: 2,
      maxStep: 4,
      lead: { name: "Mary", phone: "", email: "", street: "", city: "", zip: "", notes: "" },
    })
    expect(incomplete.step).toBe(0)
    expect(incomplete.maxStep).toBe(5)
    expect(incomplete.lead.firstName).toBe("Mary")
    expect(incomplete.lead.state).toBe("NC")

    const complete = normalizeStoredSession({
      step: 5,
      maxStep: 5,
      lead: {
        name: "Mary Anne Smith",
        phone: "9195550148",
        email: "mary@example.com",
        street: "14 Oak Lane",
        city: "Cary",
        zip: "27513",
        notes: "Gate code 1234",
      },
    })
    expect(complete.step).toBe(QUOTE_STEP)
    expect(complete.maxStep).toBe(QUOTE_STEP)
    expect(complete.lead).toMatchObject({ firstName: "Mary Anne", lastName: "Smith", state: "NC", notes: "Gate code 1234" })

    const current = normalizeStoredSession({
      step: QUOTE_STEP,
      maxStep: QUOTE_STEP,
      lead: readyLead(),
    })
    expect(current.step).toBe(QUOTE_STEP)
    expect(current.lead.firstName).toBe("Mary Anne")
  })
})
