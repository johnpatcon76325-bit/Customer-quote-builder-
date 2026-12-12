export type SqftBand = "under_2000" | "2000_3000" | "3000_4500" | "4500_plus"
export type ServiceAmps = "100" | "200" | "400" | "unsure"
export type PanelLocation = "garage" | "exterior" | "basement" | "interior"
export type Municipality =
  | "raleigh"
  | "cary"
  | "apex"
  | "wake_forest"
  | "durham"
  | "chapel_hill"
  | "other"
export type AcCount = 1 | 2 | 3
export type Fuel = "natural_gas" | "lp"
export type GasDistance = "le_15" | "16_25" | "26_35" | "36_50" | "50_plus"
export type ElectricalRun = "le_15" | "16_30" | "31_50" | "over_50"
export type Trenching = "none" | "1_25" | "over_25"
export type MeterUpgrade = "no" | "unsure" | "yes"
export type PadChoice = "precast" | "custom"
export type BrandChoice = "kohler" | "generac" | "portable"
export type Cooling = "air" | "liquid"
export type PortableAmps = 30 | 50
export type WarrantyChoice = "standard_5" | "extended_10"
export type MonitoringChoice = "none" | "hardwired" | "cellular"

export interface Answers {
  sqft: SqftBand | null
  serviceAmps: ServiceAmps | null
  panelLocation: PanelLocation | null
  municipality: Municipality | null
  acCount: AcCount | null
  electricRange: boolean
  electricDryer: boolean
  electricWaterHeater: boolean
  electricFurnace: boolean
  evCharger: boolean
  hotTub: boolean
  fuel: Fuel | null
  gasDistance: GasDistance | null
  electricalRun: ElectricalRun | null
  trenching: Trenching | null
  meterUpgrade: MeterUpgrade | null
  pad: PadChoice | null
  brand: BrandChoice | null
  coolingOverride: Cooling | null
  kwOverride: number | null
  portableAmps: PortableAmps
  warranty: WarrantyChoice
  surge: boolean
  emp: boolean
  monitoring: MonitoringChoice
  coldWeather: boolean
}

export const WIZARD_LABELS = ["Contact", "Home", "Loads", "Site", "Photos", "Package"] as const
export const QUOTE_STEP = WIZARD_LABELS.length

export interface Lead {
  firstName: string
  lastName: string
  phone: string
  email: string
  street: string
  city: string
  state: string
  zip: string
  notes: string
}

export interface PhotoAttachment {
  slot: string
  label: string
  fileName: string
  contentType: string
  byteLength: number
  dataUrl: string
}

export function emptyAnswers(): Answers {
  return {
    sqft: null,
    serviceAmps: null,
    panelLocation: null,
    municipality: null,
    acCount: null,
    electricRange: false,
    electricDryer: false,
    electricWaterHeater: false,
    electricFurnace: false,
    evCharger: false,
    hotTub: false,
    fuel: null,
    gasDistance: null,
    electricalRun: null,
    trenching: null,
    meterUpgrade: null,
    pad: null,
    brand: null,
    coolingOverride: null,
    kwOverride: null,
    portableAmps: 50,
    warranty: "standard_5",
    surge: false,
    emp: false,
    monitoring: "none",
    coldWeather: false,
  }
}

export function emptyLead(): Lead {
  return {
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    street: "",
    city: "",
    state: "NC",
    zip: "",
    notes: "",
  }
}
