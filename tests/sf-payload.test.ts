import { describe, expect, it } from "vitest"
import { buildQuote } from "../src/lib/quote.ts"
import { buildApiPreview, buildCustomerBody, buildEstimateBody, splitName } from "../src/lib/sf/payload.ts"
import type { Lead } from "../src/lib/types.ts"
import { answered } from "./helpers.ts"

const lead: Lead = {
  firstName: "Mary Anne",
  lastName: "Smith",
  phone: "(919) 555-0148",
  email: "mary@example.com",
  street: "14 Oak Lane",
  city: "Cary",
  state: "NC",
  zip: "27513",
  notes: "Gate code 1234",
}

describe("Service Fusion payload builder", () => {
  it("splits names and builds the customer body Service Fusion expects", () => {
    expect(splitName("Mary Anne Smith")).toEqual({ fname: "Mary Anne", lname: "Smith" })
    expect(splitName("Prince")).toEqual({ fname: "Prince", lname: "Customer" })
    const customer = buildCustomerBody(lead)
    expect(customer.customer_name).toBe("Mary Anne Smith")
    expect(customer.contacts[0]).toMatchObject({
      fname: "Mary Anne",
      lname: "Smith",
      is_primary: true,
      phones: [{ phone: "(919) 555-0148", type: "Mobile" }],
      emails: [{ email: "mary@example.com", class: "Personal" }],
    })
    expect(customer.locations[0]).toMatchObject({
      street_1: "14 Oak Lane",
      city: "Cary",
      state_prov: "NC",
      postal_code: "27513",
      is_primary: true,
    })
  })

  it("maps catalog lines, a negative 10% discount, NON tax, and NEC notes", () => {
    const answers = answered({ serviceAmps: "400", municipality: "raleigh" })
    const quote = buildQuote(answers)
    const estimate = buildEstimateBody({
      customerName: "4812",
      quote,
      answers,
      lead,
      photoLabels: ["Main Electrical Panel, Door Open"],
    })

    expect(estimate.customer_name).toBe("4812")
    expect(estimate.status).toBe("Pending Review")
    expect(estimate.source).toBe("Virtual Generator Quote Builder")
    expect(estimate.contact_first_name).toBe("Mary Anne")
    expect(estimate.contact_last_name).toBe("Smith")
    expect(estimate.state_prov).toBe("NC")
    expect(estimate.note_to_customer).toContain("Virtual Estimate — Subject to 2-Minute Photo Verification")
    expect(estimate.note_to_customer).toContain("NC Electrical License #34860")

    const packageLine = estimate.services.find((service) => service.service.startsWith("14kW Kohler"))
    expect(packageLine).toMatchObject({
      service: "14kW Kohler Air Cooled Turnkey Install (100A/200A)",
      rate: 15596,
      multiplier: 1,
      tax: "NON",
    })
    expect(estimate.services.find((service) => service.name === "Additional 200A Kohler ATS (Required for 400A Service, w/ SAK)")?.rate).toBe(1350)
    expect(estimate.services.find((service) => service.name === "City of Raleigh Permit Upcharge (vs standard $225-$275)")?.rate).toBe(450)
    expect(estimate.services.find((service) => service.name === "1st Year Annual Maintenance")?.rate).toBe(0)
    expect(estimate.services.find((service) => service.name === "Lifetime Craftsmanship Warranty (Labor)")?.rate).toBe(0)
    expect(estimate.services.find((service) => service.name === "Permits")?.rate).toBe(0)
    expect(estimate.services.find((service) => service.name === "10% Generator Discount")).toMatchObject({
      rate: -1559.6,
      multiplier: 1,
      tax: "NON",
    })
    expect(estimate.other_charges).toBeUndefined()
    expect(estimate.tech_notes).toContain("NEC 702.4")
    expect(estimate.tech_notes).toContain("Second 200A ATS: required")
    expect(estimate.street_1).toBe("14 Oak Lane")
    expect(estimate.city).toBe("Cary")
    expect(estimate.postal_code).toBe("27513")
    expect(estimate.tech_notes).toContain("Mary Anne Smith")
    expect(estimate.tech_notes).toContain("(919) 555-0148")
    expect(estimate.tech_notes).toContain("mary@example.com")
    expect(estimate.tech_notes).toContain("14 Oak Lane, Cary, NC 27513")
    expect(estimate.tech_notes).toContain("Gate code 1234")
    expect(estimate.tech_notes).toContain("Main Electrical Panel, Door Open")
    expect(estimate.tech_notes).not.toContain("data:image")
  })

  it("can send the discount as a Service Fusion other charge instead of a negative line", () => {
    const answers = answered()
    const quote = buildQuote(answers)
    const estimate = buildEstimateBody({
      customerName: "9",
      quote,
      answers,
      lead,
      discountAsOtherCharge: true,
    })
    expect(estimate.services.find((service) => service.name === "10% Generator Discount")).toBeUndefined()
    expect(estimate.other_charges).toEqual([
      {
        name: "10% Generator Discount",
        other_charge: "10% Generator Discount",
        rate: 1559.6,
        is_percentage: false,
      },
    ])
  })

  it("builds the demo preview from the same estimate body", () => {
    const answers = answered()
    const quote = buildQuote(answers)
    const preview = buildApiPreview({ quote, answers, lead })
    const estimateStep = preview.steps.find((step) => step.step === "create_estimate")
    expect(preview.steps.map((step) => step.url)).toEqual([
      "https://api.servicefusion.com/oauth/access_token",
      "https://api.servicefusion.com/v1/customers?filters%5Bemail%5D=mary%40example.com",
      "https://api.servicefusion.com/v1/customers",
      "https://api.servicefusion.com/v1/estimates",
    ])
    expect(JSON.stringify(preview)).not.toContain("super-secret")
    expect(preview.steps[0]?.body).toMatchObject({
      grant_type: "client_credentials",
      client_id: "<SF_CLIENT_ID>",
      client_secret: "<SF_CLIENT_SECRET>",
    })
    expect(estimateStep?.body).toMatchObject({ status: "Pending Review", source: "Virtual Generator Quote Builder" })
    expect(preview.sms).toContain("Turn 2 Electric")
    expect(preview.sms).toContain("Mary Anne Smith")
    expect(preview.sms).toContain("(919) 555-0148")
    expect(preview.sms).toContain("mary@example.com")
    expect(preview.sms).toContain("14 Oak Lane, Cary, NC 27513")
    expect(preview.sms).toContain("NC Electrical License #34860")
    expect(preview.sms).toContain("Estimated price range:")
    expect(preview.sms).not.toContain("Estimated total")
  })

  it("sends the service state from step 1 and defaults a blank state to NC", () => {
    const moved = buildCustomerBody({ ...lead, state: "sc", phone: "9195550148" })
    expect(moved.customer_name).toBe("Mary Anne Smith")
    expect(moved.contacts[0]?.phones[0]?.phone).toBe("(919) 555-0148")
    expect(moved.locations[0]?.state_prov).toBe("SC")
    const estimate = buildEstimateBody({
      customerName: "4812",
      quote: buildQuote(answered()),
      answers: answered(),
      lead: { ...lead, state: "sc" },
    })
    expect(estimate.state_prov).toBe("SC")
    expect(estimate.contact_first_name).toBe("Mary Anne")
    expect(estimate.contact_last_name).toBe("Smith")
    expect(buildCustomerBody({ ...lead, state: "" }).locations[0]?.state_prov).toBe("NC")
  })
})
