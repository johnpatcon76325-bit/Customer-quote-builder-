import { handleQuoteRequest, type BridgeEnv } from "../src/lib/sf/handle-quote.ts"

export interface Env extends BridgeEnv {}

/** Cloudflare Worker entry. Bind the same secret names as the Vercel function. */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleQuoteRequest(request, env)
  },
}
