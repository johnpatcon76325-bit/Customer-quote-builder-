import type { BrandChoice, Cooling } from "./types.ts"

/**
 * Prices and names from Turn 2 Electric's Service Fusion extract
 * (data/turn2-generator-pricing.json, 2026-12-11).
 *
 * The Kohler 10-year extended warranty uses the verified sold price of $1,000.
 * The catalog list for that warranty is $1,400. The City of Raleigh line is the
 * $450 upcharge; the city's full fee is $725 and a standard permit is already
 * included on turnkey work.
 */
export interface CatalogUnit {
  kw: number
  name: string
  price: number
  cost?: number
  electricalOnly?: boolean
}

export interface NamedPrice {
  name: string
  price: number
}

export const LICENSE = "NC Electrical License #34860"
export const COMPANY = "Turn 2 Electric"
export const SOURCE_NAME = "Virtual Generator Quote Builder"
export const DEFAULT_ESTIMATE_STATUS = "Pending Review"
export const VIRTUAL_ESTIMATE_BANNER = "Virtual Estimate — Subject to 2-Minute Photo Verification"
export const DISCOUNT_NAME = "10% Generator Discount"
export const DISCOUNT_PERCENT = 10
export const CARD_FEE_PERCENT = 4
export const PORTABLE_TAX_NUMERATOR = 75
export const PORTABLE_TAX_DENOMINATOR = 1000
export const RALEIGH_PERMIT_FEE = 725
export const GAS_BASE_FT = 15
export const GAS_BLOCK_FT = 10

export const GENERATORS: Record<"kohler" | "generac", Record<Cooling, CatalogUnit[]>> = {
  kohler: {
    air: [
      { kw: 12, name: "12kW Kohler Air Cooled Turnkey Install", price: 14500, cost: 5250 },
      { kw: 14, name: "14kW Kohler Air Cooled Turnkey Install (100A/200A)", price: 15596, cost: 5643 },
      { kw: 20, name: "20kW Kohler Air Cooled Turnkey Install", price: 17150.99, cost: 8575.55 },
      { kw: 26, name: "26kW Kohler Air Cooled Turnkey Install (200A ATS)", price: 17250, cost: 8980 },
    ],
    liquid: [
      { kw: 24, name: "24kW Kohler Liquid Cooled Turnkey Install", price: 29750, cost: 19785 },
      { kw: 30, name: "30kW Kohler Liquid Cooled (Electrical Only)", price: 24500, electricalOnly: true },
      { kw: 48, name: "48kW Kohler Liquid Cooled Turnkey Install", price: 36720, cost: 1500 },
    ],
  },
  generac: {
    air: [
      { kw: 14, name: "14kW Generac Air Cooled Turnkey Install", price: 14000 },
      { kw: 18, name: "18kW Generac Air Cooled Turnkey Install", price: 14000, cost: 9080 },
      { kw: 22, name: "22kW Generac Air Cooled Turnkey Install", price: 15400, cost: 8008 },
      { kw: 24, name: "24kW Generac Air Cooled Turnkey Install", price: 16250 },
      { kw: 26, name: "26kW Generac Air Cooled Turnkey Install", price: 17650 },
      { kw: 28, name: "28kW Generac Air Cooled Turnkey Install", price: 18900, cost: 9450 },
    ],
    liquid: [
      { kw: 38, name: "38kW Generac Liquid Cooled", price: 19085.25, cost: 13130.88 },
      { kw: 45, name: "45kW Generac Liquid Cooled", price: 24300, cost: 17522.65 },
    ],
  },
}

export const ADDONS = {
  portable30: { name: "30A Portable Generator Circuit (Inlet Box + Interlock)", price: 850 },
  portable50: { name: "50A Portable Generator Plug Install (Inlet + 25ft Cord + Permit)", price: 1200 },
  kohlerAts: { name: "Additional 200A Kohler ATS (Required for 400A Service, w/ SAK)", price: 1350 },
  generacAts: { name: "Additional Transfer Switch (Generic/Generac)", price: 1180 },
  serviceUpgrade200: { name: "200A Service Upgrade for ATS", price: 1500 },
  kohlerSac60: { name: "Kohler Load Shed Module (PSP SAC-60 / Hot Tub / A/C)", price: 300 },
  generacSmm50: { name: "Generac 50A Smart Management Module (SMM)", price: 275 },
  generacSmm100: { name: "Generac 100A Smart Management Module (SMM)", price: 550 },
  gasNg: { name: "Natural Gas Installation (up to 15ft)", price: 1500 },
  gasLp: { name: "Propane / LP Gas Installation (up to 15ft)", price: 1250 },
  gasExtra: { name: "Additional Gas Run Footage (per 10ft over 15ft)", price: 150 },
  meter: { name: "2lb Gas Meter Upgrade Prep", price: 325 },
  trenchShort: { name: "Trenching Fee (1-25ft)", price: 375 },
  trenchLong: { name: "Trenching Fee (Extended >25ft)", price: 600 },
  pad: { name: "Custom Concrete Generator Pad (vs standard precast)", price: 1000 },
  precast: { name: "Standard Precast Generator Pad (Included)", price: 0 },
  kohlerWarranty5: { name: "Kohler 5-Year Standard Warranty", price: 0 },
  kohlerWarranty10: { name: "Kohler 10-Year Extended Warranty", price: 1000 },
  generacWarranty5: { name: "5-Year Standard Warranty", price: 0 },
  generacWarranty10: { name: "Generac Years 6-10 Extended Warranty (10yr total)", price: 1100 },
  maintenance: { name: "1st Year Annual Maintenance", price: 0 },
  craftsmanship: { name: "Lifetime Craftsmanship Warranty (Labor)", price: 0 },
  permits: { name: "Permits", price: 0 },
  surge: { name: "Eaton Premium Whole-Home Surge Protector", price: 350 },
  emp: { name: "EMP Shield - Generator", price: 595 },
  kohlerMonitorHardwired: { name: "Kohler Hardwired Monitoring", price: 135 },
  kohlerMonitorCellular: { name: "Kohler Cellular Monitoring Kit", price: 399 },
  generacMonitorHardwired: { name: "Hardwired Monitoring", price: 135 },
  generacMonitorCellular: { name: "Cellular Monitoring", price: 399 },
  kohlerColdWeather: { name: "Kohler Cold Weather Kit", price: 650 },
  generacColdWeather: { name: "Cold Weather Kit", price: 650 },
  raleigh: { name: "City of Raleigh Permit Upcharge (vs standard $225-$275)", price: 450 },
  tax: { name: "NC Sales/Service Tax (7.5%)", price: 0 },
} as const satisfies Record<string, NamedPrice>

export function airMaxKw(brand: Exclude<BrandChoice, "portable">): number {
  const units = GENERATORS[brand].air
  return units[units.length - 1]?.kw ?? 0
}

export function unitsFor(brand: Exclude<BrandChoice, "portable">, cooling: Cooling): CatalogUnit[] {
  return GENERATORS[brand][cooling]
}

export function smallestUnit(units: readonly CatalogUnit[], kw: number): CatalogUnit {
  const last = units[units.length - 1]
  if (!last) throw new Error("Generator catalog is empty")
  return units.find((unit) => unit.kw >= kw) ?? last
}
