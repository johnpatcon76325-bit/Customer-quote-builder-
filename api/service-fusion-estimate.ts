import type { IncomingMessage, ServerResponse } from "node:http"
import { handleQuoteRequest, type BridgeEnv } from "../src/lib/sf/handle-quote.ts"

function bridgeEnv(): BridgeEnv {
  return {
    SF_CLIENT_ID: process.env.SF_CLIENT_ID,
    SF_CLIENT_SECRET: process.env.SF_CLIENT_SECRET,
    SF_DEFAULT_ESTIMATE_STATUS: process.env.SF_DEFAULT_ESTIMATE_STATUS,
    SF_SOURCE: process.env.SF_SOURCE,
    SF_DISCOUNT_AS_OTHER_CHARGE: process.env.SF_DISCOUNT_AS_OTHER_CHARGE,
    GHL_WEBHOOK_URL: process.env.GHL_WEBHOOK_URL,
    ALLOWED_ORIGIN: process.env.ALLOWED_ORIGIN,
  }
}

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk)
  }
  return Buffer.concat(chunks)
}

/** Vercel Node serverless entry. Secrets stay in the function environment. */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const host = req.headers.host ?? "localhost"
  const url = `https://${host}${req.url ?? "/"}`
  const method = req.method ?? "GET"
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value)
    else if (Array.isArray(value)) headers.set(key, value.join(", "))
  }
  const hasBody = method !== "GET" && method !== "HEAD"
  const request = new Request(url, {
    method,
    headers,
    body: hasBody ? new Uint8Array(await readBody(req)) : undefined,
  })
  const response = await handleQuoteRequest(request, bridgeEnv())
  res.statusCode = response.status
  response.headers.forEach((value, key) => {
    res.setHeader(key, value)
  })
  res.end(Buffer.from(await response.arrayBuffer()))
}
