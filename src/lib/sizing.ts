import {
  HOME_AIR_MAX_KW,
  nearestResidentialKw,
  preferredCooling,
  resolveCatalogUnit,
  smallestResidentialKw,
} from "./catalog.ts"
import type { AcCount, Answers, Cooling, SqftBand } from "./types.ts"

/**
 * Field sizing for NEC 702.4 optional standby.
 *
 * Square footage sets a base that already covers the house and one HVAC system.
 * Extra appliances are added on top. The recommendation is the smallest home
 * size Turn 2 sells (18, 20, 24, or 26 kW) that covers that calculated load.
 * If the full load is over 26 kW but the essential load still fits 26 kW,
 * recommend 26 kW and shed discretionary loads. 48 kW is recommended only when
 * the essential load (house, one HVAC system, water heater, electric furnace)
 * is above 26 kW.
 *
 * If the full load fits the chosen unit, no load shed is required. If it does
 * not, discretionary loads are shed (EV, hot tub, extra air conditioners,
 * range, dryer) until the running load fits. Electric heat and water heat are
 * kept unless the unit cannot hold them.
 *
 * Three or more A/C or heat pump units are always shed down to one running
 * unit on air-cooled generators, because those compressors cannot start together.
 *
 * The Package step still lets the customer choose 18, 20, 24, 26, or 48 kW.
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
  catalogKw: number
  catalogPrice: number
  catalogNote: string | null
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

function recommendResidentialKw(home: HomeAnalysis): number {
  if (home.essentialKw > HOME_AIR_MAX_KW) return 48
  const forcedIds = new Set(home.loads.filter((load) => load.forceShedOnAir).map((load) => load.id))
  const wanted = roundKw(
    home.baseKw + home.loads.filter((load) => !forcedIds.has(load.id)).reduce((sum, load) => sum + load.kw, 0),
  )
  if (wanted <= HOME_AIR_MAX_KW) return smallestResidentialKw(wanted)
  return HOME_AIR_MAX_KW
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
  const liquidRequired = home.essentialKw > HOME_AIR_MAX_KW
  const liquidSuggested = liquidRequired || home.sqft === "4500_plus" || home.fullLoadKw > HOME_AIR_MAX_KW
  const recommendedKw = recommendResidentialKw(home)
  const unitKw = override?.kw != null ? nearestResidentialKw(override.kw) : recommendedKw
  const cooling = preferredCooling(unitKw)
  const resolved = resolveCatalogUnit(brand, unitKw)
  const forced = cooling === "air" ? home.loads.filter((load) => load.forceShedOnAir) : []
  const fitted = fitLoads(unitKw, home.baseKw, home.loads, forced)
  const sheds: ShedLoad[] = fitted.shed.map((load) => ({
    id: load.id,
    label: load.label,
    kw: load.kw,
    amps: load.amps,
    reason: shedReason(load, cooling),
  }))
  const heatNotCovered = sheds.some((load) => load.id === "furnace")
  const dualAtsRequired = answers.serviceAmps === "400"
  const serviceUpgradeRequired = answers.serviceAmps === "100" && unitKw > 18

  const explanations: string[] = []
  if (home.acAssumed) {
    explanations.push("This preview assumes one A/C or heat pump until you pick a count.")
  }
  if (liquidRequired && cooling === "liquid") {
    explanations.push(
      `The essential load is about ${home.essentialKw} kW, past the 26 kW home sizes. NEC 702.4 needs the 48 kW liquid-cooled unit so the generator is not overloaded.`,
    )
  } else if (sheds.length > 0) {
    explanations.push(
      `NEC 702.4 lets us set a ${unitKw} kW generator and automatically pause heavy appliances instead of sizing for every load at once.`,
    )
  } else {
    explanations.push(
      `This ${unitKw} kW unit covers the calculated load without load shedding, which satisfies NEC 702.4.`,
    )
  }
  if (resolved.note) {
    explanations.push(resolved.note)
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
      "The main service is 100A. A standby larger than 18 kW needs a 200A service so the transfer switch has a legal place to land.",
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
    explanations.push("This air-cooled size is below the 48 kW unit this home's essential load calls for.")
  }

  return {
    brand,
    cooling,
    unitKw,
    unitName: resolved.unit.name,
    catalogKw: resolved.unit.kw,
    catalogPrice: resolved.unit.price,
    catalogNote: resolved.note,
    electricalOnly: resolved.unit.electricalOnly === true,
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
