import type { Lead } from "./types.ts"

export type CustomerField = "firstName" | "lastName" | "phone" | "email" | "street" | "city" | "state" | "zip"
export type LeadErrors = Partial<Record<CustomerField, string>>

const FIELD_ORDER: CustomerField[] = ["firstName", "lastName", "phone", "email", "street", "city", "state", "zip"]
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ZIP = /^\d{5}(?:-\d{4})?$/

export function cleanState(state: string | undefined): string {
  return (state ?? "").toUpperCase().replace(/[^A-Za-z]/g, "").slice(0, 2)
}

/** Two-letter state for Service Fusion. Blank or incomplete values stay on the North Carolina default. */
export function serviceState(state: string | undefined): string {
  const clean = cleanState(state)
  return clean.length === 2 ? clean : "NC"
}

export function phoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.startsWith("1") && digits.length > 10) return digits.slice(1, 11)
  return digits.slice(0, 10)
}

export function formatPhone(raw: string): string {
  const digits = phoneDigits(raw)
  if (digits.length === 0) return ""
  if (digits.length < 4) return `(${digits}`
  if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}

export function formatZip(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 9)
  if (digits.length <= 5) return digits
  return `${digits.slice(0, 5)}-${digits.slice(5)}`
}

export function fullName(lead: Pick<Lead, "firstName" | "lastName">): string {
  return [lead.firstName.trim(), lead.lastName.trim()].filter(Boolean).join(" ")
}

export function formatServiceAddress(lead: Pick<Lead, "street" | "city" | "state" | "zip">): string {
  const cityState = [lead.city.trim(), serviceState(lead.state)].filter(Boolean).join(", ")
  const locality = [cityState, lead.zip.trim()].filter(Boolean).join(" ")
  return [lead.street.trim(), locality].filter(Boolean).join(", ")
}

export function validateCustomer(lead: Lead): LeadErrors {
  const errors: LeadErrors = {}
  if (!lead.firstName.trim()) errors.firstName = "Add your first name."
  if (!lead.lastName.trim()) errors.lastName = "Add your last name."
  if (phoneDigits(lead.phone).length !== 10) errors.phone = "Use a 10-digit mobile number."
  if (!EMAIL.test(lead.email.trim())) errors.email = "Add a real email."
  if (!lead.street.trim()) errors.street = "Add the street address."
  if (!lead.city.trim()) errors.city = "Add the city."
  if (cleanState(lead.state).length !== 2) errors.state = "Use a 2-letter state."
  if (!ZIP.test(lead.zip.trim())) errors.zip = "Use a 5-digit ZIP."
  return errors
}

export function firstCustomerErrorKey(errors: LeadErrors): CustomerField | null {
  return FIELD_ORDER.find((key) => errors[key]) ?? null
}

export function firstCustomerError(errors: LeadErrors): string {
  const key = firstCustomerErrorKey(errors)
  return key ? (errors[key] ?? "") : ""
}

export function customerReady(lead: Lead): boolean {
  return firstCustomerError(validateCustomer(lead)) === ""
}

export function canonicalizeLead(input: (Partial<Lead> & { name?: string }) | undefined): Lead {
  const legacy = input?.name?.trim() ?? ""
  let firstName = input?.firstName?.trim() ?? ""
  let lastName = input?.lastName?.trim() ?? ""
  if (!firstName && !lastName && legacy) {
    const parts = legacy.split(/\s+/).filter(Boolean)
    firstName = parts.length > 1 ? parts.slice(0, -1).join(" ") : (parts[0] ?? "")
    lastName = parts.length > 1 ? (parts[parts.length - 1] ?? "") : ""
  }
  const state = cleanState(input?.state)
  return {
    firstName,
    lastName,
    phone: formatPhone(input?.phone ?? ""),
    email: input?.email?.trim() ?? "",
    street: input?.street?.trim() ?? "",
    city: input?.city?.trim() ?? "",
    state: state || "NC",
    zip: formatZip(input?.zip ?? ""),
    notes: input?.notes?.trim() ?? "",
  }
}
