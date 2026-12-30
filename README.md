# Turn 2 Electric — Virtual Generator Quote

A mobile-first questionnaire that prices a standby or portable generator from Turn 2 Electric's Service Fusion catalog, then creates a **Pending Review** estimate once `SF_CLIENT_ID` and `SF_CLIENT_SECRET` are set.

Homeowners finish in about a minute. The office gets an itemized estimate, the NEC 702.4 sizing notes, and the four site photos (forwarded to GoHighLevel when a webhook is configured).

## Local demo

```bash
npm install
npm test
npm run dev
```

Leave `VITE_QUOTE_API_URL` empty. The quote screen runs in **Preview / Demo Mode**. The homeowner sees a price range, can text or email the quote, and can open the tech takeoff sheet. The Service Fusion payload preview is still on that screen.

## Phase 1 display rules

The pricing engine is unchanged. The customer sees a range of **±$2,000** around the engine estimate, rounded to whole dollars. The low end never goes below **$0** (a $1,161 portable interlock would otherwise show −$839). Confirm that floor with Jack.

The takeoff quantities are **default, confirm with Jack**. They are derived from generator size, ATS amperage, panel distance, and the site answers.

The logo on screen is the official Turn 2 Electric artwork from turn2electrical.com, with the black field keyed out so it can sit on the glass header.

## Pricing rules

Numbers and line-item names come from `data/turn2-generator-pricing.json` (Service Fusion extract, 2026-12-11).

- Turnkey standby is **NON** (capital improvement). Portable equipment is taxed at **7.5%** after the discount. The Raleigh permit line is not taxed.
- **10% Generator Discount** applies to the generator package only.
- Kohler 10-year extended warranty uses the verified sold price of **$1,000** (catalog list is $1,400).
- City of Raleigh's fee is **$725**. A standard permit is already included, so the quote adds the **$450** upcharge named `City of Raleigh Permit Upcharge (vs standard $225-$275)`.
- Gas includes 15 ft. Extra footage is **$150 per started 10 ft**, priced at the top of the range. 36–50 ft is four sections ($600). Over 50 ft includes those four sections and is flagged for a photo check.
- Trenching is $375 (1–25 ft) or $600 (over 25 ft). A 2 lb meter prep is $325. A custom pad is $1,000.
- 400A service (two 200A disconnects) adds a second ATS: Kohler `Additional 200A Kohler ATS (Required for 400A Service, w/ SAK)` at $1,350, or Generac `Additional Transfer Switch (Generic/Generac)` at $1,180.
- A 100A service adds `200A Service Upgrade for ATS` at $1,500 when the chosen standby is larger than 18 kW.
- Card payments show a **4%** fee. It is not added to the estimate total.
- Catalog costs are kept in the JSON for reference and are **not** written onto the estimate. A few liquid-cooled cost fields in the extract are incomplete.

NEC 702.4 sizing lives in `src/lib/sizing.ts`. Square footage sets a base that already includes one HVAC system. Extra appliances stack on top. The recommendation is the smallest home size Turn 2 quotes (18, 20, 24, or 26 kW) that covers that load. If the full load is over 26 kW but the essential load still fits, the recommendation stays 26 kW and discretionary loads are shed. 48 kW is recommended only when the essential load is above 26 kW. The Package step lets the customer choose any of 18, 20, 24, 26, or 48 kW. Loads that do not fit are shed with Kohler PSP SAC-60 modules or Generac 50A/100A SMMs. Three or more air conditioners are always shed down to one running unit on air-cooled sets.

Catalog prices stay on the Service Fusion extract. Generac has an 18 kW line at $14,000. Kohler has no 18 kW line, so an 18 kW Kohler quote uses the existing 20 kW Kohler catalog price. Kohler 24 kW exists only as liquid-cooled, so a home 24 kW Kohler quote uses the 26 kW air-cooled catalog price. Generac has no 20 kW or 48 kW line, so those quotes use the nearest existing Generac catalog prices (22 kW and 45 kW). No new prices are invented.

## Service Fusion bridge

The browser posts the questionnaire to `VITE_QUOTE_API_URL`. The bridge recomputes the price on the server.

1. `POST https://api.servicefusion.com/oauth/access_token` with `grant_type=client_credentials`.
2. `GET /v1/customers?filters[email]=` then `filters[phone]=`. Create the customer with `POST /v1/customers` when both miss.
3. `POST /v1/estimates` with `status` from `SF_DEFAULT_ESTIMATE_STATUS` (default `Pending Review`), `source` `Virtual Generator Quote Builder`, catalog line items, the 10% discount, and the homeowner answers plus sizing notes in `tech_notes`.
4. Optional `POST` to `GHL_WEBHOOK_URL` with the lead, total, SMS summary, and compressed photos. A webhook failure does not roll back the estimate.

Every service line is sent with `tax: "NON"`. Portable tax is its own line, `NC Sales/Service Tax (7.5%)`, so the account's automatic tax does not have to be configured and will not double-charge if estimates are non-taxable by default. Confirm that before go-live.

The discount is a service line with a **negative rate** named `10% Generator Discount`. If Service Fusion rejects negative rates, create a discount Other Charge with that exact name and set `SF_DISCOUNT_AS_OTHER_CHARGE=true`.

Before the first live estimate:

- Create an OAuth application and copy the client id and secret into the server env only.
- Add a source whose short name is `Virtual Generator Quote Builder`, or set `SF_SOURCE` to a source that already exists.
- Add an estimate status named `Pending Review`, or set `SF_DEFAULT_ESTIMATE_STATUS` to a status the account already has. A mismatch returns a 422 from Service Fusion.

Photos are not attached to the Service Fusion estimate (the create-estimate body has no picture upload). They are listed in `tech_notes` and included on the GoHighLevel webhook.

### Vercel

`api/service-fusion-estimate.ts` is the Node serverless entry. Set the server variables in the Vercel project, set `VITE_QUOTE_API_URL` to `https://<project>.vercel.app/api/service-fusion-estimate`, and deploy. The Vite app and the function ship together.

### Cloudflare Workers

```bash
npx wrangler secret put SF_CLIENT_ID
npx wrangler secret put SF_CLIENT_SECRET
npx wrangler secret put GHL_WEBHOOK_URL
npx wrangler deploy
```

`worker/index.ts` accepts the quote `POST` on any path. Point `VITE_QUOTE_API_URL` at the worker URL. For local worker dev, put the same keys in `.dev.vars` (gitignored).

## Scripts

- `npm test` — pricing, NEC 702.4 sizing, 400A / 100A logic, gas and trench math, discount and tax, the Service Fusion payload and bridge, the customer price range (including the $0 floor), and takeoff quantities.
- `npm run dev` — questionnaire.
- `npm run build` — typecheck and production build.
