import { airMaxKw, smallestUnit, unitsFor } from "./catalog.ts"
import type { AcCount, Answers, Cooling, SqftBand } from "./types.ts"

/**
 * Field sizing for NEC 702.4 optional standby.
 *
 * Square footage sets a base that already covers the house and one HVAC system.
 * Extra appliances are added on top. If the full load fits an air-cooled unit,
 * no load shed is required. If it does not, discretionary loads are shed
 * (EV, hot tub, extra air conditioners, range, dryer) until the running load
 * fits. Electric heat and water heat are kept unless the unit cannot hold them.
 *
 * Three or more A/C or heat pump units are always shed down to one running
 * unit on air-cooled generators, because those compressors cannot start together.
 *
 * Liquid-cooled is the recommendation only when the essential load (house, one
 * HVAC system, water heater, electric furnace) is above that brand's largest
 * air-cooled unit. Large homes can still choose liquid-cooled on the last step.
 */
export const SQFT_BASE_KW: Record<SqftBand, number> = {
  under_2000: 14,
  "2000_3000": 20,
  "3000_4500": 22,
  "4500_plus": 26,
}

export const LOAD_KW = {
  extraAc: 5,
  electricRange: 8,
  electricDryer: 5,
  electricWaterHeater: 4.5,
  electricFurnace: 15,
  evCharger: 7.2,
  hotTub: 6,
} as const

export interface HomeLoad {
  id: string
  label: string
  kw: number
  amps: 50 | 100
  /** Lower numbers are shed first. */
  shedRank: number
  forceShedOnAir: boolean
  lastResort: boolean
}

export interface ShedLoad {
  id: string
  label: string
  kw: number
  amps: 50 | 100
  reason: string
}

export interface BrandPlan {
  brand: "kohler" | "generac"
  cooling: Cooling
  unitKw: number
  unitName: string
  electricalOnly: boolean
  baseKw: number
  essentialKw: number
  fullLoadKw: number
  managedKw: number
  sheds: ShedLoad[]
  loadShedRequired: boolean
  liquidRequired: boolean
  liquidSuggested: boolean
  dualAtsRequired: boolean
  serviceUpgradeRequired: boolean
  undersized: boolean
  heatNotCovered: boolean
  explanations: string[]
}

export interface HomeAnalysis {
  sqft: SqftBand
  acCount: AcCount
  acAssumed: boolean
  baseKw: number
  essentialKw: number
  fullLoadKw: number
  loads: HomeLoad[]
}

function roundKw(kw: number): number {
  return Math.round(kw * 10) / 10
}

export function analyzeHome(answers: Answers): HomeAnalysis | null {
  if (!answers.sqft) return null
  const acCount: AcCount = answers.acCount ?? 1
  const loads: HomeLoad[] = []
  const extraCount = acCount >= 3 ? 2 : Math.max(0, acCount - 1)
  for (let index = 0; index < extraCount; index += 1) {
    loads.push({
      id: `extra_ac_${index + 1}`,
      label: extraCount === 1 ? "Second A/C or heat pump" : `Extra A/C or heat pump ${index + 1}`,
      kw: LOAD_KW.extraAc,
      amps: 50,
      shedRank: 30,
      forceShedOnAir: acCount >= 3,
      lastResort: false,
    })
  }
  if (answers.electricRange) {
    loads.push({
      id: "range",
      label: "Electric range",
      kw: LOAD_KW.electricRange,
      amps: 50,
      shedRank: 40,
      forceShedOnAir: false,
      lastResort: false,
    })
  }
  if (answers.electricDryer) {
    loads.push({
      id: "dryer",
      label: "Electric dryer",
      kw: LOAD_KW.electricDryer,
      amps: 50,
      shedRank: 50,
      forceShedOnAir: false,
      lastResort: false,
    })
  }
  if (answers.hotTub) {
    loads.push({
      id: "hot_tub",
      label: "Hot tub or pool",
      kw: LOAD_KW.hotTub,
      amps: 50,
      shedRank: 20,
      forceShedOnAir: false,
      lastResort: false,
    })
  }
  if (answers.evCharger) {
    loads.push({
      id: "ev",
      label: "EV charger",
      kw: LOAD_KW.evCharger,
      amps: 50,
      shedRank: 10,
      forceShedOnAir: false,
      lastResort: false,
    })
  }
  if (answers.electricWaterHeater) {
    loads.push({
      id: "water_heater",
      label: "Electric water heater",
      kw: LOAD_KW.electricWaterHeater,
      amps: 50,
      shedRank: 80,
      forceShedOnAir: false,
      lastResort: true,
    })
  }
  if (answers.electricFurnace) {
    loads.push({
      id: "furnace",
      label: "Electric furnace",
      kw: LOAD_KW.electricFurnace,
      amps: 100,
      shedRank: 90,
      forceShedOnAir: false,
      lastResort: true,
    })
  }

  const baseKw = SQFT_BASE_KW[answers.sqft]
  const essentialKw = roundKw(
    baseKw + loads.filter((load) => load.lastResort).reduce((sum, load) => sum + load.kw, 0),
  )
  const fullLoadKw = roundKw(baseKw + loads.reduce((sum, load) => sum + load.kw, 0))
  return {
    sqft: answers.sqft,
    acCount,
    acAssumed: answers.acCount == null,
    baseKw,
    essentialKw,
    fullLoadKw,
    loads,
  }
}

function fitLoads(unitKw: number, baseKw: number, loads: HomeLoad[], forced: HomeLoad[]) {
  const forcedIds = new Set(forced.map((load) => load.id))
  const flexible = loads.filter((load) => !forcedIds.has(load.id))
  const keepFirst = [...flexible].sort((a, b) => b.shedRank - a.shedRank)
  let remaining = unitKw - baseKw
  const undersized = remaining < -1e-6
  if (remaining < 0) remaining = 0
  const kept: HomeLoad[] = []
  const shed = [...forced]
  for (const load of keepFirst) {
    if (load.kw <= remaining + 1e-6) {
      kept.push(load)
      remaining -= load.kw
    } else {
      shed.push(load)
    }
  }
  const managedKw = roundKw(baseKw + kept.reduce((sum, load) => sum + load.kw, 0))
  return { kept, shed, managedKw, undersized }
}

function shedReason(load: HomeLoad, cooling: Cooling): string {
  if (load.forceShedOnAir && cooling === "air") {
    return "Three or more air conditioners should not start together on an air-cooled generator."
  }
  if (load.lastResort) {
    return "It does not fit on this unit. A larger generator is the way to run it during an outage."
  }
  return "Left running, it would push the load past this generator's rating."
}

export function planStandby(
  answers: Answers,
  brand: "kohler" | "generac",
  override?: { cooling?: Cooling | null; kw?: number | null },
): BrandPlan | null {
  const home = analyzeHome(answers)
  if (!home) return null
  const airMax = airMaxKw(brand)
  const liquidRequired = home.essentialKw > airMax
  const liquidSuggested = liquidRequired || home.sqft === "4500_plus" || home.fullLoadKw > airMax
  const cooling = override?.cooling ?? (liquidRequired ? "liquid" : "air")
  const family = unitsFor(brand, cooling)
  const forced = cooling === "air" ? home.loads.filter((load) => load.forceShedOnAir) : []
  const forcedIds = new Set(forced.map((load) => load.id))
  const wanted = roundKw(
    home.baseKw + home.loads.filter((load) => !forcedIds.has(load.id)).reduce((sum, load) => sum + load.kw, 0),
  )
  let unit = smallestUnit(family, wanted)
  if (override?.kw != null) {
    const picked = family.find((candidate) => candidate.kw === override.kw)
    if (picked) unit = picked
  }
  const fitted = fitLoads(unit.kw, home.baseKw, home.loads, forced)
  const sheds: ShedLoad[] = fitted.shed.map((load) => ({
    id: load.id,
    label: load.label,
    kw: load.kw,
    amps: load.amps,
    reason: shedReason(load, cooling),
  }))
  const heatNotCovered = sheds.some((load) => load.id === "furnace")
  const dualAtsRequired = answers.serviceAmps === "400"
  const serviceUpgradeRequired = answers.serviceAmps === "100" && unit.kw > 14

  const explanations: string[] = []
  if (home.acAssumed) {
    explanations.push("This preview assumes one A/C or heat pump until you pick a count.")
  }
  if (liquidRequired && cooling === "liquid") {
    explanations.push(
      `The essential load is about ${home.essentialKw} kW, past the largest ${airMax} kW air-cooled ${brand === "kohler" ? "Kohler" : "Generac"}. NEC 702.4 needs a liquid-cooled unit so the generator is not overloaded.`,
    )
  } else if (sheds.length > 0) {
    explanations.push(
      `NEC 702.4 lets us set a ${unit.kw} kW generator and automatically pause heavy appliances instead of sizing for every load at once.`,
    )
  } else {
    explanations.push(
      `This ${unit.kw} kW unit covers the calculated load without load shedding, which satisfies NEC 702.4.`,
    )
  }
  if (dualAtsRequired) {
    explanations.push(
      "A 400A service is two 200A disconnects side by side. Whole-home backup needs a second 200A automatic transfer switch.",
    )
  }
  if (answers.serviceAmps === "unsure") {
    explanations.push(
      "Service size is not confirmed. If the photo shows two 200A mains, a second transfer switch gets added.",
    )
  }
  if (serviceUpgradeRequired) {
    explanations.push(
      "The main service is 100A. A standby larger than 14 kW needs a 200A service so the transfer switch has a legal place to land.",
    )
  }
  if (home.acCount >= 3) {
    explanations.push(
      "Three or more A/C or heat pump units are counted as two extra units. Any unit beyond that is confirmed from the panel photo.",
    )
  }
  if (fitted.undersized) {
    explanations.push("The selected generator is smaller than the home's base load. Choose a larger size before you rely on this number.")
  }
  if (heatNotCovered) {
    explanations.push("Electric heat does not fit on this generator. It will not run during an outage unless you step up in size.")
  }
  if (cooling === "air" && liquidRequired) {
    explanations.push("Air-cooled is below the liquid-cooled size this home's essential load calls for.")
  }

  return {
    brand,
    cooling,
    unitKw: unit.kw,
    unitName: unit.name,
    electricalOnly: unit.electricalOnly === true,
    baseKw: home.baseKw,
    essentialKw: home.essentialKw,
    fullLoadKw: home.fullLoadKw,
    managedKw: fitted.managedKw,
    sheds,
    loadShedRequired: sheds.length > 0,
    liquidRequired,
    liquidSuggested,
    dualAtsRequired,
    serviceUpgradeRequired,
    undersized: fitted.undersized,
    heatNotCovered,
    explanations,
  }
}
