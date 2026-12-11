import {
  ADDONS,
  DISCOUNT_NAME,
  GENERATORS,
  PORTABLE_TAX_DENOMINATOR,
  PORTABLE_TAX_NUMERATOR,
  RALEIGH_PERMIT_FEE,
} from "./catalog.ts"
import { percentOf, toCents } from "./money.ts"
import { planStandby, type BrandPlan } from "./sizing.ts"
import { gasExtraBlocks } from "./site.ts"
import type { Answers, ElectricalRun, GasDistance, PanelLocation } from "./types.ts"

export type QuoteSection = "package" | "electrical" | "gas_site" | "options" | "included" | "discount" | "tax"

export interface QuoteLine {
  id: string
  section: QuoteSection
  name: string
  detail?: string
  quantity: number
  unitCents: number
  amountCents: number
}

export interface Quote {
  ready: boolean
  headline: string
  lines: QuoteLine[]
  kohler: BrandPlan | null
  generac: BrandPlan | null
  active: BrandPlan | null
  portable: boolean
  subtotalCents: number
  discountCents: number
  taxCents: number
  totalCents: number
  cardFeeCents: number
  taxMode: "NON" | "NC_7_5"
  taxNote: string
  warnings: string[]
  gasNeedsReview: boolean
}

const PRICED_SECTIONS = new Set<QuoteSection>(["package", "electrical", "gas_site", "options"])

const GAS_LABEL: Record<GasDistance, string> = {
  le_15: "15 ft or less",
  "16_25": "16–25 ft",
  "26_35": "26–35 ft",
  "36_50": "36–50 ft",
  "50_plus": "over 50 ft",
}

const RUN_LABEL: Record<ElectricalRun, string> = {
  le_15: "15 ft or less",
  "16_30": "16–30 ft",
  "31_50": "31–50 ft",
  over_50: "over 50 ft",
}

const PANEL_LABEL: Record<PanelLocation, string> = {
  garage: "Garage",
  exterior: "Exterior",
  basement: "Basement",
  interior: "Interior",
}

export function panelLabel(panel: PanelLocation): string {
  return PANEL_LABEL[panel]
}

export function gasDistanceLabel(distance: GasDistance): string {
  return GAS_LABEL[distance]
}

export function electricalRunLabel(run: ElectricalRun): string {
  return RUN_LABEL[run]
}

function line(
  id: string,
  section: QuoteSection,
  name: string,
  unitDollars: number,
  quantity = 1,
  detail?: string,
): QuoteLine {
  const unitCents = toCents(unitDollars)
  return {
    id,
    section,
    name,
    detail,
    quantity,
    unitCents,
    amountCents: unitCents * quantity,
  }
}

function emptyQuote(): Quote {
  return {
    ready: false,
    headline: "Your estimate starts with the home size",
    lines: [],
    kohler: null,
    generac: null,
    active: null,
    portable: false,
    subtotalCents: 0,
    discountCents: 0,
    taxCents: 0,
    totalCents: 0,
    cardFeeCents: 0,
    taxMode: "NON",
    taxNote: "Tax is calculated once a package is selected.",
    warnings: [],
    gasNeedsReview: false,
  }
}

function moduleLines(plan: BrandPlan): QuoteLine[] {
  if (plan.sheds.length === 0) return []
  const covered = plan.sheds.map((shed) => shed.label).join(", ")
  if (plan.brand === "kohler") {
    const heat = plan.sheds.some((shed) => shed.amps === 100)
    return [
      line(
        "load-shed-kohler",
        "electrical",
        ADDONS.kohlerSac60.name,
        ADDONS.kohlerSac60.price,
        plan.sheds.length,
        heat
          ? `Covers ${covered}. Electric heat may need a second module if the strips are over 60A — confirmed from the panel photo.`
          : `Covers ${covered}.`,
      ),
    ]
  }
  const lines: QuoteLine[] = []
  const fifty = plan.sheds.filter((shed) => shed.amps === 50)
  const hundred = plan.sheds.filter((shed) => shed.amps === 100)
  if (fifty.length > 0) {
    lines.push(
      line(
        "load-shed-generac-50",
        "electrical",
        ADDONS.generacSmm50.name,
        ADDONS.generacSmm50.price,
        fifty.length,
        `Covers ${fifty.map((shed) => shed.label).join(", ")}.`,
      ),
    )
  }
  if (hundred.length > 0) {
    lines.push(
      line(
        "load-shed-generac-100",
        "electrical",
        ADDONS.generacSmm100.name,
        ADDONS.generacSmm100.price,
        hundred.length,
        `Covers ${hundred.map((shed) => shed.label).join(", ")}.`,
      ),
    )
  }
  return lines
}

export function questionnaireReady(answers: Answers): boolean {
  return Boolean(
    answers.sqft &&
      answers.serviceAmps &&
      answers.panelLocation &&
      answers.municipality &&
      answers.acCount &&
      answers.fuel &&
      answers.gasDistance &&
      answers.electricalRun &&
      answers.trenching &&
      answers.meterUpgrade &&
      answers.pad,
  )
}

export function buildQuote(answers: Answers): Quote {
  const kohler = planStandby(answers, "kohler")
  const generac = planStandby(answers, "generac")
  if (!kohler || !generac) return emptyQuote()

  const portable = answers.brand === "portable"
  const brand = answers.brand === "generac" ? "generac" : "kohler"
  const active = portable
    ? null
    : planStandby(answers, brand, { cooling: answers.coolingOverride, kw: answers.kwOverride })
  if (!portable && !active) return emptyQuote()

  const lines: QuoteLine[] = []
  const warnings: string[] = []
  let gasNeedsReview = false

  if (portable) {
    const chosen = answers.portableAmps === 30 ? ADDONS.portable30 : ADDONS.portable50
    lines.push(
      line(
        "package",
        "package",
        chosen.name,
        chosen.price,
        1,
        "Budget backup for selected circuits. This is not a whole-home automatic standby.",
      ),
    )
    warnings.push(
      "A portable interlock backs up circuits you choose through an inlet. It does not start the house automatically and it is not a whole-home standby.",
    )
    if (answers.serviceAmps === "400") {
      warnings.push("A portable inlet does not feed both 200A disconnects. This quote does not add a second transfer switch.")
    }
  } else if (active) {
    const detail = [
      active.electricalOnly ? "Catalog price is electrical only. Gas and site work are itemized below." : "",
      answers.serviceAmps === "100" && active.unitKw <= 14 ? "Priced for a 100A or 200A service." : "",
    ]
      .filter(Boolean)
      .join(" ")
    lines.push(line("package", "package", active.unitName, unitPrice(active.brand, active.cooling, active.unitKw), 1, detail || undefined))
    if (active.dualAtsRequired) {
      const ats = active.brand === "kohler" ? ADDONS.kohlerAts : ADDONS.generacAts
      lines.push(
        line(
          "dual-ats",
          "electrical",
          ats.name,
          ats.price,
          1,
          "Required for 400A service, which is two 200A disconnects.",
        ),
      )
    }
    if (active.serviceUpgradeRequired) {
      lines.push(
        line(
          "service-upgrade",
          "electrical",
          ADDONS.serviceUpgrade200.name,
          ADDONS.serviceUpgrade200.price,
          1,
          "Brings a 100A service up so a standby larger than 14 kW can land a 200A transfer switch.",
        ),
      )
    }
    lines.push(...moduleLines(active))
    warnings.push(...active.explanations.filter((note) => !note.startsWith("This preview assumes")))
  }

  if (!portable && answers.fuel && answers.gasDistance) {
    const base = answers.fuel === "lp" ? ADDONS.gasLp : ADDONS.gasNg
    const extra = gasExtraBlocks(answers.gasDistance)
    gasNeedsReview = extra.needsReview
    lines.push(
      line(
        "gas-base",
        "gas_site",
        base.name,
        base.price,
        1,
        `Meter or tank to generator: ${GAS_LABEL[answers.gasDistance]}.`,
      ),
    )
    if (extra.blocks > 0) {
      lines.push(
        line(
          "gas-extra",
          "gas_site",
          ADDONS.gasExtra.name,
          ADDONS.gasExtra.price,
          extra.blocks,
          extra.needsReview
            ? "Includes the run through 50 ft. Footage past 50 ft is $150 per extra 10 ft and is confirmed from photos."
            : `Priced at the top of the ${GAS_LABEL[answers.gasDistance]} range (${extra.blocks} × 10 ft sections past 15 ft).`,
        ),
      )
    }
    if (extra.needsReview) {
      warnings.push(
        "The gas run is over 50 ft. This quote includes the run through 50 ft. Additional 10 ft sections are $150 and get confirmed from the photos.",
      )
    }
  }

  if (!portable && answers.meterUpgrade === "yes") {
    lines.push(line("meter", "gas_site", ADDONS.meter.name, ADDONS.meter.price))
  }
  if (!portable && answers.meterUpgrade === "unsure") {
    warnings.push(
      `A 2 lb gas meter upgrade is not included. If the utility requires it, add ${ADDONS.meter.name} at $${ADDONS.meter.price}.`,
    )
  }

  if (!portable && answers.trenching === "1_25") {
    lines.push(line("trench", "gas_site", ADDONS.trenchShort.name, ADDONS.trenchShort.price))
  }
  if (!portable && answers.trenching === "over_25") {
    lines.push(line("trench", "gas_site", ADDONS.trenchLong.name, ADDONS.trenchLong.price))
  }

  if (!portable && answers.pad === "custom") {
    lines.push(line("pad", "gas_site", ADDONS.pad.name, ADDONS.pad.price, 1, "In place of the standard precast pad."))
  }
  if (!portable && answers.pad === "precast") {
    lines.push(line("pad-included", "included", ADDONS.precast.name, 0))
  }

  if (!portable && answers.electricalRun) {
    const long = answers.electricalRun === "over_50"
    if (long) {
      warnings.push(
        "The electrical run is over 50 ft. A typical run is included in the turnkey price. Extra wire is confirmed from the photos.",
      )
    }
  }

  if (answers.panelLocation === "basement" || answers.panelLocation === "interior") {
    warnings.push(
      `The panel is ${PANEL_LABEL[answers.panelLocation].toLowerCase()}. That can mean a longer conduit run. No fee is added until the photos are checked.`,
    )
  }

  if (answers.municipality === "raleigh") {
    lines.push(
      line(
        "raleigh",
        "options",
        ADDONS.raleigh.name,
        ADDONS.raleigh.price,
        1,
        `City of Raleigh permit fee is $${RALEIGH_PERMIT_FEE}. A standard permit is included, so this quote adds the $${ADDONS.raleigh.price} upcharge.`,
      ),
    )
  }

  if (!portable && active) {
    if (answers.warranty === "extended_10") {
      const warranty = active.brand === "kohler" ? ADDONS.kohlerWarranty10 : ADDONS.generacWarranty10
      lines.push(line("warranty", "options", warranty.name, warranty.price))
    }
    const standard = active.brand === "kohler" ? ADDONS.kohlerWarranty5 : ADDONS.generacWarranty5
    lines.push(line("warranty-standard", "included", standard.name, 0))
    if (answers.monitoring === "hardwired") {
      const monitor = active.brand === "kohler" ? ADDONS.kohlerMonitorHardwired : ADDONS.generacMonitorHardwired
      lines.push(line("monitor", "options", monitor.name, monitor.price))
    }
    if (answers.monitoring === "cellular") {
      const monitor = active.brand === "kohler" ? ADDONS.kohlerMonitorCellular : ADDONS.generacMonitorCellular
      lines.push(line("monitor", "options", monitor.name, monitor.price))
    }
    if (answers.coldWeather) {
      const kit = active.brand === "kohler" ? ADDONS.kohlerColdWeather : ADDONS.generacColdWeather
      lines.push(line("cold-weather", "options", kit.name, kit.price))
    }
    lines.push(line("maintenance", "included", ADDONS.maintenance.name, 0))
    lines.push(line("permits", "included", ADDONS.permits.name, 0, 1, "Standard municipal permit. Raleigh is itemized above when it applies."))
  }

  if (answers.surge) {
    lines.push(line("surge", "options", ADDONS.surge.name, ADDONS.surge.price))
  }
  if (answers.emp) {
    lines.push(line("emp", "options", ADDONS.emp.name, ADDONS.emp.price))
  }
  lines.push(line("craftsmanship", "included", ADDONS.craftsmanship.name, 0))

  const packageLine = lines.find((entry) => entry.section === "package")
  const packageCents = packageLine?.amountCents ?? 0
  const discountCents = percentOf(packageCents, 10)
  if (discountCents > 0) {
    lines.push(
      line(
        "discount",
        "discount",
        DISCOUNT_NAME,
        0,
        1,
        "10% off the generator package only. Gas, site work, and add-ons are not discounted.",
      ),
    )
    const discount = lines.find((entry) => entry.id === "discount")
    if (discount) {
      discount.unitCents = -discountCents
      discount.amountCents = -discountCents
    }
  }

  const subtotalCents = lines
    .filter((entry) => PRICED_SECTIONS.has(entry.section))
    .reduce((sum, entry) => sum + entry.amountCents, 0)

  let taxCents = 0
  let taxMode: Quote["taxMode"] = "NON"
  let taxNote =
    "Tax: NON (capital improvement). No sales tax on this turnkey standby install."
  if (portable) {
    taxMode = "NC_7_5"
    const permitCents = lines.find((entry) => entry.id === "raleigh")?.amountCents ?? 0
    const taxableCents = Math.max(0, subtotalCents - permitCents - discountCents)
    taxCents = percentOf(taxableCents, PORTABLE_TAX_NUMERATOR, PORTABLE_TAX_DENOMINATOR)
    taxNote = "7.5% North Carolina sales and service tax on portable equipment. The Raleigh permit upcharge is not taxed."
    if (taxCents > 0) {
      lines.push(line("tax", "tax", ADDONS.tax.name, 0, 1, taxNote))
      const taxLine = lines.find((entry) => entry.id === "tax")
      if (taxLine) {
        taxLine.unitCents = taxCents
        taxLine.amountCents = taxCents
      }
    }
  }

  const totalCents = subtotalCents - discountCents + taxCents
  const cardFeeCents = percentOf(totalCents, 4)
  const headline = packageLine?.name ?? "Virtual generator quote"

  return {
    ready: questionnaireReady(answers),
    headline,
    lines,
    kohler,
    generac,
    active,
    portable,
    subtotalCents,
    discountCents,
    taxCents,
    totalCents,
    cardFeeCents,
    taxMode,
    taxNote,
    warnings: unique(warnings),
    gasNeedsReview,
  }
}

function unitPrice(brand: "kohler" | "generac", cooling: "air" | "liquid", kw: number): number {
  const found = GENERATORS[brand][cooling].find((unit) => unit.kw === kw)
  if (!found) throw new Error(`Missing ${brand} ${cooling} ${kw} kW`)
  return found.price
}

function unique(values: string[]): string[] {
  return [...new Set(values)]
}
