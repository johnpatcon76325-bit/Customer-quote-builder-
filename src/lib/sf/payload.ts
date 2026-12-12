import {
  COMPANY,
  DEFAULT_ESTIMATE_STATUS,
  DISCOUNT_NAME,
  LICENSE,
  SOURCE_NAME,
  VIRTUAL_ESTIMATE_BANNER,
} from "../catalog.ts"
import { formatPhone, formatServiceAddress, fullName, phoneDigits, serviceState } from "../lead.ts"
import { formatMoney } from "../money.ts"
import { electricalRunLabel, gasDistanceLabel, panelLabel, type Quote, type QuoteLine } from "../quote.ts"
import { buildSmsSummary } from "../sms.ts"
import type { Answers, Lead } from "../types.ts"

export interface SfServiceLine {
  service: string
  name: string
  description: string
  multiplier: number
  rate: number
  tax: "NON"
}

export interface SfOtherCharge {
  name: string
  other_charge: string
  rate: number
  is_percentage: false
}

export interface SfCustomerBody {
  customer_name: string
  private_notes: string
  is_taxable: false
  contacts: Array<{
    fname: string
    lname: string
    is_primary: true
    phones: Array<{ phone: string; type: "Mobile" }>
    emails: Array<{ email: string; class: "Personal" }>
  }>
  locations: Array<{
    street_1: string
    city: string
    state_prov: string
    postal_code: string
    country: "USA"
    nickname: "Home"
    is_primary: true
    is_bill_to: true
  }>
}

export interface SfEstimateBody {
  customer_name: string
  description: string
  tech_notes: string
  note_to_customer: string
  status: string
  source: string
  contact_first_name: string
  contact_last_name: string
  street_1: string
  city: string
  state_prov: string
  postal_code: string
  services: SfServiceLine[]
  other_charges?: SfOtherCharge[]
}

export function splitName(full: string): { fname: string; lname: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { fname: "Homeowner", lname: "Customer" }
  if (parts.length === 1) return { fname: parts[0] ?? "Homeowner", lname: "Customer" }
  return { fname: parts.slice(0, -1).join(" "), lname: parts[parts.length - 1] ?? "Customer" }
}

export function digits(phone: string): string {
  return phoneDigits(phone)
}

export function contactNames(lead: Pick<Lead, "firstName" | "lastName">): { fname: string; lname: string } {
  const fname = lead.firstName.trim()
  const lname = lead.lastName.trim()
  if (!fname && !lname) return splitName("")
  return { fname: fname || "Homeowner", lname: lname || "Customer" }
}

function sfPhone(phone: string): string {
  return phoneDigits(phone).length === 10 ? formatPhone(phone) : phone.trim()
}

export function buildCustomerBody(lead: Lead): SfCustomerBody {
  const { fname, lname } = contactNames(lead)
  return {
    customer_name: fullName(lead) || "Homeowner",
    private_notes: `Created by the ${COMPANY} ${SOURCE_NAME}.`,
    is_taxable: false,
    contacts: [
      {
        fname,
        lname,
        is_primary: true,
        phones: [{ phone: sfPhone(lead.phone), type: "Mobile" }],
        emails: [{ email: lead.email.trim(), class: "Personal" }],
      },
    ],
    locations: [
      {
        street_1: lead.street.trim(),
        city: lead.city.trim(),
        state_prov: serviceState(lead.state),
        postal_code: lead.zip.trim(),
        country: "USA",
        nickname: "Home",
        is_primary: true,
        is_bill_to: true,
      },
    ],
  }
}

export function customerLookupUrl(email: string): string {
  const params = new URLSearchParams({
    "filters[email]": email.trim(),
  })
  return `https://api.servicefusion.com/v1/customers?${params.toString()}`
}

export function customerPhoneLookupUrl(phone: string): string {
  const params = new URLSearchParams({
    "filters[phone]": digits(phone),
  })
  return `https://api.servicefusion.com/v1/customers?${params.toString()}`
}

const AMP_LABEL: Record<Answers["serviceAmps"] & string, string> = {
  "100": "100A",
  "200": "200A",
  "400": "400A / dual 200A",
  unsure: "Not sure",
}

const SQFT_LABEL: Record<NonNullable<Answers["sqft"]>, string> = {
  under_2000: "Under 2,000 sq ft",
  "2000_3000": "2,000–3,000 sq ft",
  "3000_4500": "3,000–4,500 sq ft",
  "4500_plus": "4,500+ sq ft",
}

const MUNICIPALITY_LABEL: Record<NonNullable<Answers["municipality"]>, string> = {
  raleigh: "City of Raleigh",
  cary: "Cary",
  apex: "Apex",
  wake_forest: "Wake Forest",
  durham: "Durham",
  chapel_hill: "Chapel Hill",
  other: "Other",
}

function yesNo(value: boolean): string {
  return value ? "Electric" : "Gas / none"
}

export function buildTechNotes(input: {
  quote: Quote
  answers: Answers
  lead: Lead
  photoLabels: string[]
}): string {
  const { quote, answers, lead, photoLabels } = input
  const plan = quote.active
  const lines = [
    `${COMPANY} ${SOURCE_NAME}`,
    LICENSE,
    VIRTUAL_ESTIMATE_BANNER,
    "",
    `Estimated total: ${formatMoney(quote.totalCents)}`,
    `10% Generator Discount: ${formatMoney(quote.discountCents)} off the generator package`,
    quote.taxNote,
    "",
    "Homeowner",
    `Name: ${fullName(lead) || "—"}`,
    `Phone: ${sfPhone(lead.phone) || "—"}`,
    `Email: ${lead.email.trim() || "—"}`,
    `Address: ${formatServiceAddress(lead) || "—"}`,
    lead.notes.trim() ? `Notes: ${lead.notes.trim()}` : "",
    "",
    "Questionnaire",
    `Home: ${answers.sqft ? SQFT_LABEL[answers.sqft] : "—"}`,
    `Main service: ${answers.serviceAmps ? AMP_LABEL[answers.serviceAmps] : "—"}`,
    `Panel: ${answers.panelLocation ? panelLabel(answers.panelLocation) : "—"}`,
    `Municipality: ${answers.municipality ? MUNICIPALITY_LABEL[answers.municipality] : "—"}`,
    `A/C or heat pump units: ${answers.acCount == null ? "—" : answers.acCount === 3 ? "3 or more" : String(answers.acCount)}`,
    `Range: ${yesNo(answers.electricRange)}`,
    `Dryer: ${yesNo(answers.electricDryer)}`,
    `Water heater: ${yesNo(answers.electricWaterHeater)}`,
    `Furnace: ${yesNo(answers.electricFurnace)}`,
    `EV charger: ${answers.evCharger ? "Yes" : "No"}`,
    `Hot tub or pool: ${answers.hotTub ? "Yes" : "No"}`,
    `Fuel: ${answers.fuel === "lp" ? "Propane (LP)" : answers.fuel === "natural_gas" ? "Natural gas" : "—"}`,
    `Gas distance: ${answers.gasDistance ? gasDistanceLabel(answers.gasDistance) : "—"}`,
    `Electrical run: ${answers.electricalRun ? electricalRunLabel(answers.electricalRun) : "—"}`,
    `Trenching: ${answers.trenching === "1_25" ? "1–25 ft" : answers.trenching === "over_25" ? "Over 25 ft" : answers.trenching === "none" ? "None" : "—"}`,
    `2 lb gas meter: ${answers.meterUpgrade ?? "—"}`,
    `Pad: ${answers.pad === "custom" ? "Custom poured concrete" : answers.pad === "precast" ? "Standard precast, included" : "—"}`,
    "",
    "NEC 702.4 sizing",
  ]
  if (plan) {
    lines.push(
      `Brand plan: ${plan.unitName}`,
      `Base ${plan.baseKw} kW, essential ${plan.essentialKw} kW, full calculated load ${plan.fullLoadKw} kW, managed running load ${plan.managedKw} kW.`,
      plan.loadShedRequired
        ? `Load shed required: ${plan.sheds.map((shed) => shed.label).join("; ")}.`
        : "Load shed modules: not required for this size.",
      plan.dualAtsRequired ? "Second 200A ATS: required for 400A service." : "Second 200A ATS: not required.",
      plan.serviceUpgradeRequired ? "200A service upgrade: required." : "200A service upgrade: not required.",
    )
  } else if (quote.portable) {
    lines.push("Package: portable interlock. Not a whole-home NEC 702.4 standby design.")
    if (quote.kohler) {
      lines.push(
        `Whole-home reference if they upgrade later: Kohler ${quote.kohler.unitKw} kW ${quote.kohler.cooling}-cooled, Generac ${quote.generac?.unitKw} kW ${quote.generac?.cooling}-cooled.`,
      )
    }
  }
  lines.push(...quote.warnings.map((warning) => `Note: ${warning}`))
  lines.push("")
  lines.push(photoLabels.length > 0 ? `Photos for review: ${photoLabels.join("; ")}.` : "Photos: none attached yet.")
  lines.push("Card payments add a 4% processing fee. Financing is available.")
  return lines.filter((line) => line !== "").join("\n")
}

function serviceFromLine(entry: QuoteLine): SfServiceLine {
  const description = [entry.detail, entry.quantity > 1 ? `Quantity ${entry.quantity}` : ""]
    .filter(Boolean)
    .join(" ")
  return {
    service: entry.name,
    name: entry.name,
    description,
    multiplier: entry.quantity,
    rate: entry.unitCents / 100,
    tax: "NON",
  }
}

export function buildEstimateBody(input: {
  customerName: string
  quote: Quote
  answers: Answers
  lead: Lead
  photoLabels?: string[]
  status?: string
  source?: string
  discountAsOtherCharge?: boolean
}): SfEstimateBody {
  const discountAsOtherCharge = input.discountAsOtherCharge === true
  const services = input.quote.lines
    .filter((entry) => entry.id !== "discount" || !discountAsOtherCharge)
    .filter((entry) => entry.section !== "discount" || !discountAsOtherCharge)
    .map(serviceFromLine)

  const { fname, lname } = contactNames(input.lead)
  const body: SfEstimateBody = {
    customer_name: input.customerName,
    description: `${input.quote.headline} — virtual generator quote`,
    tech_notes: buildTechNotes({
      quote: input.quote,
      answers: input.answers,
      lead: input.lead,
      photoLabels: input.photoLabels ?? [],
    }),
    note_to_customer: [
      VIRTUAL_ESTIMATE_BANNER + ".",
      "Financing is available.",
      "A 4% processing fee applies to card payments.",
      `${LICENSE}.`,
    ].join(" "),
    status: input.status?.trim() || DEFAULT_ESTIMATE_STATUS,
    source: input.source?.trim() || SOURCE_NAME,
    contact_first_name: fname,
    contact_last_name: lname,
    street_1: input.lead.street.trim(),
    city: input.lead.city.trim(),
    state_prov: serviceState(input.lead.state),
    postal_code: input.lead.zip.trim(),
    services,
  }

  if (discountAsOtherCharge && input.quote.discountCents > 0) {
    body.other_charges = [
      {
        name: DISCOUNT_NAME,
        other_charge: DISCOUNT_NAME,
        rate: input.quote.discountCents / 100,
        is_percentage: false,
      },
    ]
  }
  return body
}

export interface PreviewStep {
  step: string
  method: string
  url: string
  body?: unknown
  note?: string
}

export function buildApiPreview(input: {
  quote: Quote
  answers: Answers
  lead: Lead
  photoLabels?: string[]
  status?: string
  discountAsOtherCharge?: boolean
}): { steps: PreviewStep[]; sms: string } {
  const customer = buildCustomerBody(input.lead)
  const estimate = buildEstimateBody({
    customerName: fullName(input.lead) || "<customer name>",
    quote: input.quote,
    answers: input.answers,
    lead: input.lead,
    photoLabels: input.photoLabels,
    status: input.status,
    discountAsOtherCharge: input.discountAsOtherCharge,
  })
  return {
    sms: buildSmsSummary(input.quote, input.lead),
    steps: [
      {
        step: "oauth",
        method: "POST",
        url: "https://api.servicefusion.com/oauth/access_token",
        note: "Server-side only. The browser never sees the client id or secret.",
        body: {
          grant_type: "client_credentials",
          client_id: "<SF_CLIENT_ID>",
          client_secret: "<SF_CLIENT_SECRET>",
        },
      },
      {
        step: "lookup_customer",
        method: "GET",
        url: customerLookupUrl(input.lead.email || "homeowner@example.com"),
        note: "If email misses, the bridge retries with filters[phone]. A miss creates the customer.",
      },
      {
        step: "create_customer_if_missing",
        method: "POST",
        url: "https://api.servicefusion.com/v1/customers",
        body: customer,
      },
      {
        step: "create_estimate",
        method: "POST",
        url: "https://api.servicefusion.com/v1/estimates",
        note: "When the customer already exists, customer_name is sent as the numeric Service Fusion id.",
        body: estimate,
      },
    ],
  }
}
