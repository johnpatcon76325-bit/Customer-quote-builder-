import type { AcCount, ElectricalRun, Fuel, GasDistance, MeterUpgrade, Municipality, PadChoice, PanelLocation, ServiceAmps, SqftBand, Trenching } from "./types.ts"

export interface Choice<T extends string | number> {
  value: T
  label: string
  detail?: string
  badge?: string
}

export const SQFT_CHOICES: Choice<SqftBand>[] = [
  { value: "under_2000", label: "Under 2,000", detail: "Cottage or smaller ranch" },
  { value: "2000_3000", label: "2,000–3,000", detail: "Most single-family homes" },
  { value: "3000_4500", label: "3,000–4,500", detail: "Larger home, often two HVAC systems" },
  { value: "4500_plus", label: "4,500+", detail: "Big house or heavy electric load" },
]

export const AMP_CHOICES: Choice<ServiceAmps>[] = [
  { value: "100", label: "100A", detail: "Older homes. One smaller main breaker." },
  { value: "200", label: "200A", detail: "One main breaker. The usual whole-home service." },
  { value: "400", label: "400A / Dual 200A", detail: "Two 200A disconnects side by side." },
  { value: "unsure", label: "Not sure", detail: "We'll read it from the panel photo." },
]

export const PANEL_CHOICES: Choice<PanelLocation>[] = [
  { value: "garage", label: "Garage" },
  { value: "exterior", label: "Exterior wall" },
  { value: "basement", label: "Basement" },
  { value: "interior", label: "Interior closet" },
]

export const CITY_CHOICES: Choice<Municipality>[] = [
  { value: "raleigh", label: "City of Raleigh", detail: "City fee is $725. Standard permit is included, so the quote adds $450.", badge: "+$450" },
  { value: "cary", label: "Cary" },
  { value: "apex", label: "Apex" },
  { value: "wake_forest", label: "Wake Forest" },
  { value: "durham", label: "Durham" },
  { value: "chapel_hill", label: "Chapel Hill" },
  { value: "other", label: "Somewhere else", detail: "Standard permit stays included." },
]

export const AC_CHOICES: Choice<AcCount>[] = [
  { value: 1, label: "1 unit" },
  { value: 2, label: "2 units" },
  { value: 3, label: "3 or more" },
]

export const FUEL_CHOICES: Choice<Fuel>[] = [
  { value: "natural_gas", label: "Natural gas", detail: "From the meter. $1,500 for the first 15 ft." },
  { value: "lp", label: "Propane (LP)", detail: "From the tank. $1,250 for the first 15 ft." },
]

export const GAS_DISTANCE_CHOICES: Choice<GasDistance>[] = [
  { value: "le_15", label: "15 ft or less", detail: "Base gas price only" },
  { value: "16_25", label: "16–25 ft", detail: "+$150" },
  { value: "26_35", label: "26–35 ft", detail: "+$300" },
  { value: "36_50", label: "36–50 ft", detail: "+$600" },
  { value: "50_plus", label: "Over 50 ft", detail: "Through 50 ft, then photos" },
]

export const RUN_CHOICES: Choice<ElectricalRun>[] = [
  { value: "le_15", label: "15 ft or less" },
  { value: "16_30", label: "16–30 ft" },
  { value: "31_50", label: "31–50 ft" },
  { value: "over_50", label: "Over 50 ft", detail: "A typical run is included. Extra wire is confirmed from photos." },
]

export const TRENCH_CHOICES: Choice<Trenching>[] = [
  { value: "none", label: "No trench", detail: "Pipe and wire stay above ground or in an existing path." },
  { value: "1_25", label: "1–25 ft", detail: "$375" },
  { value: "over_25", label: "Over 25 ft", detail: "$600" },
]

export const METER_CHOICES: Choice<MeterUpgrade>[] = [
  { value: "no", label: "No" },
  { value: "unsure", label: "Not sure", detail: "Left off the total. $325 if the utility requires it." },
  { value: "yes", label: "Yes", detail: "$325 prep" },
]

export const PAD_CHOICES: Choice<PadChoice>[] = [
  { value: "precast", label: "Standard precast pad", detail: "Included in the turnkey price." },
  { value: "custom", label: "Custom poured concrete", detail: "$1,000" },
]

export const PHOTO_SLOTS = [
  { id: "panel", label: "Main Electrical Panel — Door Open", hint: "Open the door so the breaker numbers are readable." },
  { id: "meter", label: "Exterior Electric Meter Wall", hint: "Step back so the meter and the wall both show." },
  { id: "gas", label: "Gas Meter / Propane Tank", hint: "Include the meter or tank and the side of the house." },
  { id: "pad", label: "Proposed Generator Pad Location", hint: "Show the spot and anything in the way, like a deck or AC unit." },
] as const
