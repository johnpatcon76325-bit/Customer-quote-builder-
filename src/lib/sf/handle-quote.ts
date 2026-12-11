import { DEFAULT_ESTIMATE_STATUS, SOURCE_NAME } from "../catalog.ts"
import { buildQuote } from "../quote.ts"
import { buildSmsSummary } from "../sms.ts"
import { emptyAnswers, type Answers, type Lead, type PhotoAttachment } from "../types.ts"
import {
  buildCustomerBody,
  buildEstimateBody,
  customerLookupUrl,
  customerPhoneLookupUrl,
  digits,
  type SfCustomerBody,
  type SfEstimateBody,
} from "./payload.ts"

export interface BridgeEnv {
  SF_CLIENT_ID?: string
  SF_CLIENT_SECRET?: string
  SF_DEFAULT_ESTIMATE_STATUS?: string
  SF_SOURCE?: string
  SF_DISCOUNT_AS_OTHER_CHARGE?: string
  GHL_WEBHOOK_URL?: string
  ALLOWED_ORIGIN?: string
}

export interface QuoteRequestBody {
  lead?: Partial<Lead>
  answers?: Partial<Answers>
  photos?: PhotoAttachment[]
  company_website?: string
}

interface TokenCacheEntry {
  token: string
  expiresAt: number
}

const tokenCache = new Map<string, TokenCacheEntry>()
let tokenInflight: Promise<string> | null = null

export function resetTokenCache(): void {
  tokenCache.clear()
  tokenInflight = null
}

export class SfHttpError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = "SfHttpError"
    this.status = status
  }
}

function corsHeaders(env: BridgeEnv, request?: Request): Headers {
  const headers = new Headers()
  const origin = request?.headers.get("origin") ?? ""
  const allowed = (env.ALLOWED_ORIGIN ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
  if (allowed.length === 0) headers.set("access-control-allow-origin", "*")
  else if (allowed.includes(origin)) headers.set("access-control-allow-origin", origin)
  else headers.set("access-control-allow-origin", "null")
  headers.set("access-control-allow-methods", "GET, POST, OPTIONS")
  headers.set("access-control-allow-headers", "content-type")
  headers.set("access-control-max-age", "86400")
  headers.set("content-type", "application/json")
  return headers
}

function json(body: unknown, status: number, headers: Headers): Response {
  return new Response(JSON.stringify(body), { status, headers })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function sfMessage(data: unknown, fallback: string): string {
  if (!isRecord(data)) return fallback
  const message = data.message ?? data.error_description ?? data.error
  if (typeof message === "string" && message.trim()) return message.slice(0, 300)
  if (Array.isArray(data.errors)) return data.errors.map((entry) => String(entry)).join("; ").slice(0, 300)
  return fallback
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return { message: text.slice(0, 300) }
  }
}

async function sfRequest(
  url: string,
  token: string,
  fetchImpl: typeof fetch,
  init: { method: string; body?: unknown },
): Promise<{ status: number; data: unknown }> {
  const headers = new Headers({
    accept: "application/json",
    authorization: `Bearer ${token}`,
  })
  const requestInit: RequestInit = { method: init.method, headers }
  if (init.body !== undefined) {
    headers.set("content-type", "application/json")
    requestInit.body = JSON.stringify(init.body)
  }
  const response = await fetchImpl(url, requestInit)
  const data = await readJson(response)
  return { status: response.status, data }
}

export async function getAccessToken(env: BridgeEnv, fetchImpl: typeof fetch): Promise<string> {
  const clientId = env.SF_CLIENT_ID?.trim()
  const clientSecret = env.SF_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) {
    throw new SfHttpError("Service Fusion is not configured. Set SF_CLIENT_ID and SF_CLIENT_SECRET on the server.", 503)
  }
  const cached = tokenCache.get(clientId)
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token
  if (!tokenInflight) {
    tokenInflight = requestToken(clientId, clientSecret, fetchImpl).finally(() => {
      tokenInflight = null
    })
  }
  return tokenInflight
}

async function requestToken(clientId: string, clientSecret: string, fetchImpl: typeof fetch): Promise<string> {
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  })
  const response = await fetchImpl("https://api.servicefusion.com/oauth/access_token", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded",
    },
    body,
  })
  const data = await readJson(response)
  if (!response.ok) {
    throw new SfHttpError(sfMessage(data, `Service Fusion token request failed (${response.status}).`), 502)
  }
  if (!isRecord(data) || typeof data.access_token !== "string" || !data.access_token) {
    throw new SfHttpError("Service Fusion token response did not include an access token.", 502)
  }
  const expiresIn = typeof data.expires_in === "number" ? data.expires_in : 3600
  tokenCache.set(clientId, { token: data.access_token, expiresAt: Date.now() + expiresIn * 1000 })
  return data.access_token
}

export function customersFromPayload(data: unknown): Array<{ id: number; customer_name: string }> {
  const list = Array.isArray(data)
    ? data
    : isRecord(data) && Array.isArray(data.items)
      ? data.items
      : isRecord(data) && Array.isArray(data.data)
        ? data.data
        : []
  return list.filter(isCustomer)
}

function isCustomer(value: unknown): value is { id: number; customer_name: string } {
  return isRecord(value) && typeof value.id === "number" && typeof value.customer_name === "string"
}

function normalizeLead(input: Partial<Lead> | undefined): Lead {
  return {
    name: input?.name?.trim() ?? "",
    phone: input?.phone?.trim() ?? "",
    email: input?.email?.trim() ?? "",
    street: input?.street?.trim() ?? "",
    city: input?.city?.trim() ?? "",
    zip: input?.zip?.trim() ?? "",
    notes: input?.notes?.trim() ?? "",
  }
}

function normalizeAnswers(input: Partial<Answers> | undefined): Answers {
  return { ...emptyAnswers(), ...input }
}

function validate(lead: Lead, answers: Answers): string | null {
  if (!lead.name) return "Name is required."
  if (digits(lead.phone).length < 10) return "A 10-digit phone number is required."
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) return "A valid email is required."
  if (!lead.street || !lead.city || !/^\d{5}(?:-\d{4})?$/.test(lead.zip)) return "Street, city, and ZIP are required."
  if (!answers.sqft) return "Home size is required."
  if (!answers.serviceAmps || !answers.panelLocation || !answers.municipality) return "Electrical service answers are required."
  if (!answers.acCount) return "The number of A/C or heat pump units is required."
  if (!answers.fuel || !answers.gasDistance || !answers.electricalRun || !answers.trenching || !answers.meterUpgrade || !answers.pad) {
    return "Fuel and site answers are required."
  }
  return null
}

async function findOrCreateCustomer(
  token: string,
  lead: Lead,
  fetchImpl: typeof fetch,
): Promise<{ id: number; customer_name: string; created: boolean }> {
  const byEmail = await sfRequest(customerLookupUrl(lead.email), token, fetchImpl, { method: "GET" })
  if (byEmail.status === 404) {
    // no match
  } else if (byEmail.status >= 400) {
    throw new SfHttpError(sfMessage(byEmail.data, `Customer lookup failed (${byEmail.status}).`), 502)
  } else {
    const matches = customersFromPayload(byEmail.data)
    const found = matches[0]
    if (found) return { ...found, created: false }
  }

  const byPhone = await sfRequest(customerPhoneLookupUrl(lead.phone), token, fetchImpl, { method: "GET" })
  if (byPhone.status < 400) {
    const matches = customersFromPayload(byPhone.data)
    if (matches.length === 1 && matches[0]) return { ...matches[0], created: false }
  }

  const created = await sfRequest("https://api.servicefusion.com/v1/customers", token, fetchImpl, {
    method: "POST",
    body: buildCustomerBody(lead),
  })
  if (created.status >= 400) {
    throw new SfHttpError(sfMessage(created.data, `Customer create failed (${created.status}).`), 502)
  }
  const customer = isCustomer(created.data) ? created.data : customersFromPayload(created.data)[0]
  if (!customer) throw new SfHttpError("Service Fusion did not return the new customer.", 502)
  return { ...customer, created: true }
}

async function forwardWebhook(
  url: string,
  payload: unknown,
  fetchImpl: typeof fetch,
): Promise<"sent" | "failed"> {
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(payload),
    })
    return response.ok ? "sent" : "failed"
  } catch {
    return "failed"
  }
}

export async function handleQuoteRequest(
  request: Request,
  env: BridgeEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const headers = corsHeaders(env, request)
  try {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers })
    if (request.method === "GET") {
      return json({ ok: true, service: "turn2-virtual-generator-quote" }, 200, headers)
    }
    if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405, headers)

    const raw = await request.text()
    if (raw.length > 8_000_000) return json({ ok: false, error: "Quote payload is too large." }, 413, headers)
    let body: QuoteRequestBody
    try {
      body = JSON.parse(raw) as QuoteRequestBody
    } catch {
      return json({ ok: false, error: "Request body must be JSON." }, 400, headers)
    }
    if (body.company_website) return json({ ok: true, ignored: true }, 200, headers)

    const lead = normalizeLead(body.lead)
    const answers = normalizeAnswers(body.answers)
    const problem = validate(lead, answers)
    if (problem) return json({ ok: false, error: problem }, 400, headers)

    const photos = Array.isArray(body.photos) ? body.photos.slice(0, 4) : []
    for (const photo of photos) {
      if (typeof photo?.dataUrl === "string" && photo.dataUrl.length > 2_000_000) {
        return json({ ok: false, error: "One photo is still too large after compression." }, 413, headers)
      }
    }

    if (!env.SF_CLIENT_ID?.trim() || !env.SF_CLIENT_SECRET?.trim()) {
      throw new SfHttpError("Service Fusion is not configured. Set SF_CLIENT_ID and SF_CLIENT_SECRET on the server.", 503)
    }

    const quote = buildQuote(answers)
    const token = await getAccessToken(env, fetchImpl)
    const customer = await findOrCreateCustomer(token, lead, fetchImpl)
    const discountAsOtherCharge = env.SF_DISCOUNT_AS_OTHER_CHARGE === "true"
    const estimateBody: SfEstimateBody = buildEstimateBody({
      customerName: String(customer.id),
      quote,
      answers,
      lead,
      photoLabels: photos.map((photo) => photo.label || photo.slot),
      status: env.SF_DEFAULT_ESTIMATE_STATUS || DEFAULT_ESTIMATE_STATUS,
      source: env.SF_SOURCE || SOURCE_NAME,
      discountAsOtherCharge,
    })
    const estimateResponse = await sfRequest("https://api.servicefusion.com/v1/estimates", token, fetchImpl, {
      method: "POST",
      body: estimateBody,
    })
    if (estimateResponse.status >= 400) {
      throw new SfHttpError(
        sfMessage(estimateResponse.data, `Estimate create failed (${estimateResponse.status}).`),
        502,
      )
    }
    const estimateRecord = isRecord(estimateResponse.data) ? estimateResponse.data : {}
    const estimateId = typeof estimateRecord.id === "number" ? estimateRecord.id : null
    const estimateNumber = estimateRecord.number == null ? null : String(estimateRecord.number)

    let webhook: "sent" | "skipped" | "failed" = "skipped"
    if (env.GHL_WEBHOOK_URL?.trim()) {
      webhook = await forwardWebhook(
        env.GHL_WEBHOOK_URL.trim(),
        {
          source: env.SF_SOURCE || SOURCE_NAME,
          lead,
          total: quote.totalCents / 100,
          package: quote.headline,
          smsSummary: buildSmsSummary(quote, lead.name),
          estimateId,
          estimateNumber,
          photos: photos.map((photo) => ({
            slot: photo.slot,
            label: photo.label,
            fileName: photo.fileName,
            contentType: photo.contentType,
            dataUrl: photo.dataUrl,
          })),
        },
        fetchImpl,
      )
    }

    return json(
      {
        ok: true,
        mode: "service_fusion",
        customer: { id: customer.id, customer_name: customer.customer_name, created: customer.created },
        estimate: {
          id: estimateId,
          number: estimateNumber,
          status: env.SF_DEFAULT_ESTIMATE_STATUS?.trim() || DEFAULT_ESTIMATE_STATUS,
        },
        total: quote.totalCents / 100,
        webhook,
      },
      200,
      headers,
    )
  } catch (error) {
    if (error instanceof SfHttpError) return json({ ok: false, error: error.message }, error.status, headers)
    return json({ ok: false, error: "Unexpected quote bridge error." }, 500, headers)
  }
}

export type { SfCustomerBody }
