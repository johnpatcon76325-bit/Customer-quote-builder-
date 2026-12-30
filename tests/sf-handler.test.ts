import { afterEach, describe, expect, it } from "vitest"
import { handleQuoteRequest, resetTokenCache, type BridgeEnv } from "../src/lib/sf/handle-quote.ts"
import type { Lead } from "../src/lib/types.ts"
import { answered } from "./helpers.ts"

const lead: Lead = {
  firstName: "Mary Anne",
  lastName: "Smith",
  phone: "9195550148",
  email: "mary@example.com",
  street: "14 Oak Lane",
  city: "Cary",
  state: "NC",
  zip: "27513",
  notes: "",
}

const env: BridgeEnv = {
  SF_CLIENT_ID: "sf-client",
  SF_CLIENT_SECRET: "sf-secret-do-not-leak",
  SF_DEFAULT_ESTIMATE_STATUS: "Pending Review",
  SF_SOURCE: "Virtual Generator Quote Builder",
  GHL_WEBHOOK_URL: "https://hooks.example.com/ghl",
}

interface Call {
  url: string
  method: string
  body: string
  authorization: string
}

function callsOf(fetchImpl: ReturnType<typeof mockFetch>): Call[] {
  return fetchImpl.calls
}

function mockFetch(routes: Array<(call: Call) => { status: number; body: unknown }>) {
  const calls: Call[] = []
  const fetchImpl: typeof fetch = async (input, init) => {
    const body = init?.body == null ? "" : typeof init.body === "string" ? init.body : init.body instanceof URLSearchParams ? init.body.toString() : String(init.body)
    const headers = new Headers(init?.headers)
    const call: Call = {
      url: String(input),
      method: init?.method ?? "GET",
      body,
      authorization: headers.get("authorization") ?? "",
    }
    calls.push(call)
    const route = routes[calls.length - 1]
    const result = route ? route(call) : { status: 500, body: { message: "unexpected call" } }
    return new Response(JSON.stringify(result.body), { status: result.status, headers: { "content-type": "application/json" } })
  }
  return Object.assign(fetchImpl, { calls })
}

function post(body: unknown, fetchImpl: typeof fetch, bridgeEnv: BridgeEnv = env) {
  return handleQuoteRequest(
    new Request("https://quote.example.com/api/service-fusion-estimate", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://quote.example.com" },
      body: JSON.stringify(body),
    }),
    bridgeEnv,
    fetchImpl,
  )
}

afterEach(() => {
  resetTokenCache()
})

describe("Service Fusion bridge", () => {
  it("refuses to run without credentials and does not call the network", async () => {
    const fetchImpl = mockFetch([])
    const response = await post({ lead, answers: answered() }, fetchImpl, {})
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ ok: false })
    expect(fetchImpl.calls).toHaveLength(0)
  })

  it("gets a client-credentials token, creates a customer, posts a Pending Review estimate, and forwards photos to GoHighLevel", async () => {
    const fetchImpl = mockFetch([
      () => ({ status: 200, body: { access_token: "token-abc", expires_in: 3600, token_type: "Bearer" } }),
      () => ({ status: 200, body: { items: [] } }),
      () => ({ status: 200, body: { items: [] } }),
      () => ({ status: 201, body: { id: 44, customer_name: "Mary Anne Smith" } }),
      () => ({ status: 201, body: { id: 90, number: "E-1009", status: "Pending Review" } }),
      () => ({ status: 200, body: { ok: true } }),
    ])
    const response = await post(
      {
        lead,
        answers: answered({ serviceAmps: "400" }),
        photos: [{ slot: "panel", label: "Main Electrical Panel — Door Open", fileName: "panel.jpg", contentType: "image/jpeg", byteLength: 12, dataUrl: "data:image/jpeg;base64,abcd" }],
      },
      fetchImpl,
    )
    expect(response.status).toBe(200)
    const payload = await response.json()
    expect(payload).toMatchObject({
      ok: true,
      customer: { id: 44, created: true },
      estimate: { id: 90, number: "E-1009", status: "Pending Review" },
      webhook: "sent",
    })
    expect(JSON.stringify(payload)).not.toContain("sf-secret-do-not-leak")

    const [token, emailLookup, phoneLookup, createCustomer, createEstimate, webhook] = callsOf(fetchImpl)
    expect(token?.url).toBe("https://api.servicefusion.com/oauth/access_token")
    expect(token?.body).toContain("grant_type=client_credentials")
    expect(token?.body).toContain("client_id=sf-client")
    expect(token?.body).toContain("client_secret=sf-secret-do-not-leak")
    expect(token?.authorization).toBe("")
    expect(emailLookup?.url).toContain("filters%5Bemail%5D=mary%40example.com")
    expect(emailLookup?.authorization).toBe("Bearer token-abc")
    expect(phoneLookup?.url).toContain("filters%5Bphone%5D=9195550148")
    expect(createCustomer?.method).toBe("POST")
    expect(createCustomer?.url).toBe("https://api.servicefusion.com/v1/customers")
    expect(JSON.parse(createCustomer?.body ?? "{}")).toMatchObject({
      customer_name: "Mary Anne Smith",
      contacts: [
        {
          fname: "Mary Anne",
          lname: "Smith",
          is_primary: true,
          phones: [{ phone: "(919) 555-0148", type: "Mobile" }],
          emails: [{ email: "mary@example.com", class: "Personal" }],
        },
      ],
      locations: [
        {
          street_1: "14 Oak Lane",
          city: "Cary",
          state_prov: "NC",
          postal_code: "27513",
          is_primary: true,
        },
      ],
    })
    expect(createEstimate?.url).toBe("https://api.servicefusion.com/v1/estimates")
    expect(createEstimate?.authorization).toBe("Bearer token-abc")
    const estimate = JSON.parse(createEstimate?.body ?? "{}") as {
      customer_name: string
      contact_first_name: string
      contact_last_name: string
      street_1: string
      city: string
      state_prov: string
      postal_code: string
      status: string
      source: string
      services: Array<{ name: string; rate: number }>
      tech_notes: string
    }
    expect(estimate.customer_name).toBe("44")
    expect(estimate.contact_first_name).toBe("Mary Anne")
    expect(estimate.contact_last_name).toBe("Smith")
    expect(estimate.street_1).toBe("14 Oak Lane")
    expect(estimate.city).toBe("Cary")
    expect(estimate.state_prov).toBe("NC")
    expect(estimate.postal_code).toBe("27513")
    expect(estimate.status).toBe("Pending Review")
    expect(estimate.source).toBe("Virtual Generator Quote Builder")
    expect(estimate.services.find((service) => service.name.includes("20kW Kohler"))?.rate).toBe(17150.99)
    expect(estimate.services.find((service) => service.name === "10% Generator Discount")?.rate).toBe(-1715.1)
    expect(estimate.tech_notes).toContain("NEC 702.4")
    expect(estimate.tech_notes).not.toContain("base64")
    const forwarded = JSON.parse(webhook?.body ?? "{}") as { photos: Array<{ dataUrl: string }>; smsSummary: string }
    expect(forwarded.photos[0]?.dataUrl).toContain("base64")
    expect(forwarded.smsSummary).toContain("Turn 2 Electric")
    expect(webhook?.url).toBe("https://hooks.example.com/ghl")
  })

  it("reuses an email match and does not create a duplicate customer", async () => {
    const fetchImpl = mockFetch([
      () => ({ status: 200, body: { access_token: "token-abc", expires_in: 3600 } }),
      () => ({ status: 200, body: { items: [{ id: 7, customer_name: "Mary Anne Smith" }] } }),
      () => ({ status: 201, body: { id: 8, number: 12 } }),
    ])
    const response = await post({ lead, answers: answered() }, fetchImpl, { ...env, GHL_WEBHOOK_URL: undefined })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ customer: { id: 7, created: false }, webhook: "skipped" })
    expect(fetchImpl.calls.map((call) => call.method + " " + call.url.split("?")[0])).toEqual([
      "POST https://api.servicefusion.com/oauth/access_token",
      "GET https://api.servicefusion.com/v1/customers",
      "POST https://api.servicefusion.com/v1/estimates",
    ])
  })

  it("hides upstream secrets when Service Fusion rejects the token", async () => {
    const fetchImpl = mockFetch([
      () => ({ status: 401, body: { error: "invalid_client", client_secret: "sf-secret-do-not-leak" } }),
    ])
    const response = await post({ lead, answers: answered() }, fetchImpl)
    expect(response.status).toBe(502)
    const payload = await response.json()
    expect(payload).toMatchObject({ ok: false, error: "invalid_client" })
    expect(JSON.stringify(payload)).not.toContain("sf-secret-do-not-leak")
  })

  it("drops a honeypot submission without calling Service Fusion", async () => {
    const fetchImpl = mockFetch([])
    const response = await post({ lead, answers: answered(), company_website: "https://spam.example" }, fetchImpl)
    expect(response.status).toBe(200)
    expect(fetchImpl.calls).toHaveLength(0)
  })

  it.each<[Partial<Lead>, string]>([
    [{ firstName: "" }, "Add your first name."],
    [{ lastName: "" }, "Add your last name."],
    [{ phone: "555" }, "Use a 10-digit mobile number."],
    [{ email: "not-an-email" }, "Add a real email."],
    [{ street: "" }, "Add the street address."],
    [{ city: "" }, "Add the city."],
    [{ state: "N" }, "Use a 2-letter state."],
    [{ zip: "2751" }, "Use a 5-digit ZIP."],
  ])("rejects step 1 contact info before calling Service Fusion (%j)", async (patch, message) => {
    const fetchImpl = mockFetch([])
    const response = await post({ lead: { ...lead, ...patch }, answers: answered() }, fetchImpl)
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ ok: false, error: message })
    expect(fetchImpl.calls).toHaveLength(0)
  })

  it("maps a legacy full name onto Service Fusion and defaults a missing state to NC", async () => {
    const fetchImpl = mockFetch([
      () => ({ status: 200, body: { access_token: "token-abc", expires_in: 3600 } }),
      () => ({ status: 200, body: { items: [] } }),
      () => ({ status: 200, body: { items: [] } }),
      () => ({ status: 201, body: { id: 44, customer_name: "Mary Anne Smith" } }),
      () => ({ status: 201, body: { id: 90, number: "E-1010" } }),
    ])
    const response = await post(
      {
        lead: {
          name: "Mary Anne Smith",
          phone: "9195550148",
          email: "mary@example.com",
          street: "14 Oak Lane",
          city: "Cary",
          zip: "27513",
        },
        answers: answered(),
      },
      fetchImpl,
      { ...env, GHL_WEBHOOK_URL: undefined },
    )
    expect(response.status).toBe(200)
    const createCustomer = fetchImpl.calls.find((call) => call.method === "POST" && call.url.endsWith("/v1/customers"))
    expect(JSON.parse(createCustomer?.body ?? "{}")).toMatchObject({
      customer_name: "Mary Anne Smith",
      contacts: [
        {
          fname: "Mary Anne",
          lname: "Smith",
          phones: [{ phone: "(919) 555-0148", type: "Mobile" }],
          emails: [{ email: "mary@example.com", class: "Personal" }],
        },
      ],
      locations: [{ street_1: "14 Oak Lane", city: "Cary", state_prov: "NC", postal_code: "27513" }],
    })
    const createEstimate = fetchImpl.calls.find((call) => call.url.endsWith("/v1/estimates"))
    expect(JSON.parse(createEstimate?.body ?? "{}")).toMatchObject({
      contact_first_name: "Mary Anne",
      contact_last_name: "Smith",
      street_1: "14 Oak Lane",
      city: "Cary",
      state_prov: "NC",
      postal_code: "27513",
    })
  })
})
