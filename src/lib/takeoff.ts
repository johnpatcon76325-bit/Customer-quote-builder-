import { ADDONS } from "./catalog.ts"
import { electricalRunLabel, gasDistanceLabel, type Quote } from "./quote.ts"
import { gasExtraBlocks } from "./site.ts"
import type { Answers, ElectricalRun, ServiceAmps } from "./types.ts"

/**
 * DEFAULT, CONFIRM WITH JACK
 *
 * These takeoff quantities are field defaults derived from the questionnaire
 * and the selected package. They are not Turn 2's official truck-stock list.
 * Every quantity rule below is marked "default, confirm with Jack".
 */

export const TAKEOFF_RULE_TAG = "default, confirm with Jack"

export interface TakeoffLine {
  id: string
  group: "Power" | "Conduit" | "Wire" | "Gas and site" | "Equipment" | "Truck kit"
  name: string
  quantity: number
  unit: string
  detail: string
  rule: string
}

export interface TakeoffSheet {
  generatorKw: number | null
  generatorLabel: string
  atsAmps: number | null
  atsCount: number
  atsLabel: string
  generatorBreakerAmps: number | null
  panelDistanceFt: number
  panelDistanceLabel: string
  siteSummary: string[]
  lines: TakeoffLine[]
}

const RUN_FEET: Record<ElectricalRun, number> = {
  // default, confirm with Jack: pull the top of the band the homeowner picked.
  le_15: 15,
  "16_30": 30,
  "31_50": 50,
  over_50: 60,
}

function line(
  id: string,
  group: TakeoffLine["group"],
  name: string,
  quantity: number,
  unit: string,
  detail: string,
  rule: string,
): TakeoffLine {
  return { id, group, name, quantity, unit, detail, rule: `${rule} (${TAKEOFF_RULE_TAG})` }
}

/** default, confirm with Jack */
export function panelDistanceFeet(run: ElectricalRun | null): number {
  if (!run) return 15
  return RUN_FEET[run]
}

/** default, confirm with Jack */
export function atsPlan(answers: Answers, quote: Quote): { amps: number | null; count: number; label: string } {
  if (quote.portable) {
    const amps = answers.portableAmps
    return { amps, count: 0, label: `${amps}A portable interlock, no ATS` }
  }
  if (answers.serviceAmps === "400") {
    return { amps: 200, count: 2, label: "Two 200A automatic transfer switches" }
  }
  if (answers.serviceAmps === "100" && !quote.active?.serviceUpgradeRequired) {
    return { amps: 100, count: 1, label: "100A automatic transfer switch" }
  }
  return { amps: 200, count: 1, label: "200A automatic transfer switch" }
}

/** default, confirm with Jack: generator output breaker and conductors by kW at 240V. */
export function generatorGear(kw: number | null): {
  breakerAmps: number
  hot: string
  ground: string
} {
  if (kw == null) return { breakerAmps: 100, hot: "3 AWG Cu", ground: "8 AWG Cu" }
  if (kw <= 18) return { breakerAmps: 80, hot: "4 AWG Cu", ground: "8 AWG Cu" }
  if (kw <= 24) return { breakerAmps: 100, hot: "3 AWG Cu", ground: "8 AWG Cu" }
  if (kw <= 26) return { breakerAmps: 125, hot: "1 AWG Cu", ground: "6 AWG Cu" }
  return { breakerAmps: 200, hot: "3/0 AWG Cu", ground: "4 AWG Cu" }
}

/** default, confirm with Jack: copper THHN/THWN feeder by ATS ampacity. */
export function feederGauge(atsAmps: number | null, portable: boolean, portableAmps: 30 | 50): {
  hot: string
  ground: string
} {
  if (portable) {
    return portableAmps === 30 ? { hot: "10 AWG Cu", ground: "10 AWG Cu" } : { hot: "6 AWG Cu", ground: "10 AWG Cu" }
  }
  if (atsAmps === 100) return { hot: "3 AWG Cu", ground: "8 AWG Cu" }
  return { hot: "3/0 AWG Cu", ground: "4 AWG Cu" }
}

function generatorLabel(answers: Answers, quote: Quote): string {
  if (quote.portable) return answers.portableAmps === 30 ? "30A portable interlock" : "50A portable interlock"
  if (quote.active) {
    const brand = quote.active.brand === "kohler" ? "Kohler" : "Generac"
    const cooling = quote.active.cooling === "liquid" ? "liquid-cooled" : "air-cooled"
    return `${quote.active.unitKw} kW ${brand} ${cooling}`
  }
  return "Package not selected"
}

export function buildTakeoff(answers: Answers, quote: Quote): TakeoffSheet {
  const ats = atsPlan(answers, quote)
  const distanceFt = panelDistanceFeet(answers.electricalRun)
  const distanceLabel = answers.electricalRun ? electricalRunLabel(answers.electricalRun) : "15 ft or less"
  const gauge = feederGauge(ats.amps, quote.portable, answers.portableAmps)
  const runs = Math.max(1, ats.count || 1)
  const slackFt = 10 // default, confirm with Jack
  const wireFt = (distanceFt + slackFt) * runs
  const lines: TakeoffLine[] = []

  if (quote.portable) {
    const kit = answers.portableAmps === 30 ? ADDONS.portable30.name : ADDONS.portable50.name
    lines.push(
      line("portable-kit", "Equipment", kit, 1, "kit", "Inlet, interlock, and permit hardware.", "One portable kit per job"),
    )
    if (answers.portableAmps === 50) {
      lines.push(line("portable-cord", "Equipment", "50A generator cord, 25 ft", 1, "ea", "Included with the 50A kit.", "One 25 ft cord on the 50A package"))
    }
    lines.push(
      line("portable-inlet-wire", "Wire", `${gauge.hot} inlet conductors`, wireFt * 3, "ft", "Two hots and a neutral as required by the inlet.", "Panel-to-inlet run plus 10 ft slack, 3 conductors"),
    )
    lines.push(
      line("portable-inlet-ground", "Wire", `${gauge.ground} equipment ground`, wireFt, "ft", "Separate equipment-ground conductor for the inlet run.", "Panel-to-inlet run plus 10 ft slack"),
    )
    lines.push(
      line("portable-pvc", "Conduit", '1" PVC conduit', distanceFt, "ft", "Short run from the panel to the inlet.", "Use the panel-distance band"),
    )
    lines.push(
      line("portable-pvc-fittings", "Conduit", '1" PVC fittings kit', 1, "kit", "LB, adapters, couplings, straps.", "One fittings kit for a short inlet run"),
    )
  } else {
    const gear = generatorGear(quote.active?.unitKw ?? null)
    const selectedGenerator = generatorLabel(answers, quote)
    const catalogDetail =
      quote.active?.catalogNote ??
      quote.active?.unitName ??
      "Standby generator"
    lines.push(line("generator", "Equipment", selectedGenerator, 1, "ea", catalogDetail, "One generator matching the selected package"))
    lines.push(
      line(
        "gen-breaker",
        "Equipment",
        `${gear.breakerAmps}A generator output breaker`,
        1,
        "ea",
        `${quote.active?.unitKw ?? "Selected"} kW at 240V.`,
        "Breaker sized to the recommended or selected generator",
      ),
    )
    lines.push(
      line(
        "gen-wire-hot",
        "Wire",
        `${gear.hot} generator output conductors`,
        (distanceFt + slackFt) * 3,
        "ft",
        "Two hots and a neutral from the generator to the ATS.",
        "Generator output wire follows the selected kW, run plus 10 ft slack",
      ),
    )
    lines.push(
      line(
        "gen-wire-ground",
        "Wire",
        `${gear.ground} generator equipment ground`,
        distanceFt + slackFt,
        "ft",
        "Equipment ground from the generator to the ATS.",
        "Generator ground follows the selected kW, run plus 10 ft slack",
      ),
    )

    if (ats.count > 0 && ats.amps) {
      const atsName =
        quote.active?.brand === "generac"
          ? ats.count === 2
            ? ADDONS.generacAts.name
            : `Generac ${ats.amps}A automatic transfer switch`
          : ats.count === 2
            ? ADDONS.kohlerAts.name
            : ats.amps === 100
              ? "Kohler 100A automatic transfer switch"
              : "Kohler 200A automatic transfer switch"
      lines.push(
        line(
          "ats",
          "Equipment",
          atsName,
          ats.count,
          "ea",
          ats.label,
          answers.serviceAmps === "400" ? "400A service needs two 200A ATS units" : "One ATS sized to the service",
        ),
      )
    }

    const liquidFt = 10 * runs // 6 ft at the generator + 4 ft at the ATS, default, confirm with Jack
    lines.push(
      line(
        "flex",
        "Conduit",
        ats.amps === 100 ? '1-1/2" liquid-tight flex' : '2" liquid-tight flex',
        liquidFt,
        "ft",
        "Whip at the generator and whip at the transfer switch.",
        "6 ft at the generator plus 4 ft at each ATS",
      ),
    )
    lines.push(
      line(
        "flex-connectors",
        "Conduit",
        ats.amps === 100 ? '1-1/2" liquid-tight connectors' : '2" liquid-tight connectors',
        4 * runs,
        "ea",
        "Straight and 90° at each end of each whip.",
        "4 connectors per ATS run",
      ),
    )
    lines.push(
      line(
        "pvc",
        "Conduit",
        ats.amps === 100 ? '1-1/2" PVC conduit' : '2" PVC conduit',
        distanceFt * runs,
        "ft",
        `Panel to generator: ${distanceLabel}.`,
        "PVC length equals the panel-distance band, doubled on 400A",
      ),
    )
    const couplings = Math.ceil(distanceFt / 10) * runs
    lines.push(
      line("pvc-lb", "Conduit", ats.amps === 100 ? '1-1/2" PVC LB fittings' : '2" PVC LB fittings', 2 * runs, "ea", "One at the panel, one at the pad.", "2 LB bodies per run"),
    )
    lines.push(
      line(
        "pvc-adapters",
        "Conduit",
        ats.amps === 100 ? '1-1/2" PVC male adapters' : '2" PVC male adapters',
        4 * runs,
        "ea",
        "Adapters into the LBs and enclosures.",
        "4 male adapters per run",
      ),
    )
    lines.push(
      line(
        "pvc-couplings",
        "Conduit",
        ats.amps === 100 ? '1-1/2" PVC couplings' : '2" PVC couplings',
        couplings,
        "ea",
        "One coupling per 10 ft stick.",
        "Ceil(run feet / 10) couplings per run",
      ),
    )
    lines.push(
      line(
        "wire-hot",
        "Wire",
        `${gauge.hot} feeder (2 hots + neutral)`,
        wireFt * 3,
        "ft",
        `${distanceFt} ft run + ${slackFt} ft slack, ${runs} run${runs === 1 ? "" : "s"}.`,
        "Three current-carrying conductors, run plus 10 ft slack",
      ),
    )
    lines.push(
      line(
        "wire-ground",
        "Wire",
        `${gauge.ground} equipment ground`,
        wireFt,
        "ft",
        "Same length as the feeder.",
        "One ground conductor, run plus 10 ft slack",
      ),
    )

    if (answers.fuel && answers.gasDistance) {
      const gas = gasExtraBlocks(answers.gasDistance)
      const gasName = answers.fuel === "lp" ? '1" CSST / LP gas line' : '1" black iron / natural gas line'
      lines.push(
        line(
          "gas-pipe",
          "Gas and site",
          gasName,
          gas.billedThroughFt,
          "ft",
          `Meter or tank to generator: ${gasDistanceLabel(answers.gasDistance)}.`,
          "Gas footage uses the billed top of the selected band",
        ),
      )
      lines.push(line("gas-fittings", "Gas and site", "Gas shutoff, union, and sediment trap", 1, "kit", "At the generator.", "One gas trim kit per standby"))
    }
    if (answers.meterUpgrade === "yes") {
      lines.push(line("meter", "Gas and site", ADDONS.meter.name, 1, "ea", "Utility meter prep.", "Include when the homeowner said the meter needs a 2 lb upgrade"))
    }
    if (answers.trenching === "1_25" || answers.trenching === "over_25") {
      lines.push(
        line(
          "trench",
          "Gas and site",
          answers.trenching === "1_25" ? "Trench, 1–25 ft" : "Trench, over 25 ft",
          1,
          "run",
          "Open trench for gas and/or electrical.",
          "One trench matching the site answer",
        ),
      )
    }
    lines.push(
      line(
        "pad",
        "Gas and site",
        answers.pad === "custom" ? ADDONS.pad.name : ADDONS.precast.name,
        1,
        "ea",
        answers.pad === "custom" ? "Poured pad." : "Standard precast pad.",
        "One pad matching the site answer",
      ),
    )

    if (quote.active) {
      for (const shed of quote.active.sheds) {
        const moduleName =
          quote.active.brand === "kohler"
            ? ADDONS.kohlerSac60.name
            : shed.amps === 100
              ? ADDONS.generacSmm100.name
              : ADDONS.generacSmm50.name
        lines.push(line(`shed-${shed.id}`, "Equipment", moduleName, 1, "ea", shed.label, "One load-shed module per shed load from the sizing engine"))
      }
    }
    if (answers.warranty === "extended_10" && quote.active) {
      const warranty = quote.active.brand === "kohler" ? ADDONS.kohlerWarranty10.name : ADDONS.generacWarranty10.name
      lines.push(line("warranty", "Equipment", warranty, 1, "ea", "Paperwork in the job packet.", "Include when the 10-year warranty is selected"))
    }
    if (answers.monitoring !== "none" && quote.active) {
      const monitor =
        answers.monitoring === "cellular"
          ? quote.active.brand === "kohler"
            ? ADDONS.kohlerMonitorCellular.name
            : ADDONS.generacMonitorCellular.name
          : quote.active.brand === "kohler"
            ? ADDONS.kohlerMonitorHardwired.name
            : ADDONS.generacMonitorHardwired.name
      lines.push(line("monitor", "Equipment", monitor, 1, "ea", "Monitoring kit.", "Include the selected monitoring kit"))
    }
    if (answers.coldWeather && quote.active) {
      const kit = quote.active.brand === "kohler" ? ADDONS.kohlerColdWeather.name : ADDONS.generacColdWeather.name
      lines.push(line("cold", "Equipment", kit, 1, "ea", "Cold weather kit.", "Include when the cold weather kit is selected"))
    }
  }

  if (answers.surge) lines.push(line("surge", "Equipment", ADDONS.surge.name, 1, "ea", "Whole-home surge.", "Include when surge is selected"))
  if (answers.emp) lines.push(line("emp", "Equipment", ADDONS.emp.name, 1, "ea", "EMP shield.", "Include when EMP is selected"))
  if (answers.municipality === "raleigh") {
    lines.push(line("raleigh", "Truck kit", "City of Raleigh permit packet", 1, "ea", "Upcharge permit.", "Include the Raleigh packet when the city is Raleigh"))
  }

  lines.push(line("ppe", "Truck kit", "Lockout kit, labels, and anti-oxidant", 1, "kit", "Standard truck kit.", "One truck kit per job"))
  lines.push(line("staples", "Truck kit", "Straps, anchors, and sealant", 1, "kit", "Mounting and weather seal.", "One mounting kit per job"))

  const siteSummary = [
    answers.serviceAmps ? `Service: ${serviceLabel(answers.serviceAmps)}` : "Service: not answered",
    answers.panelLocation ? `Panel: ${answers.panelLocation}` : "Panel: not answered",
    answers.fuel ? `Fuel: ${answers.fuel === "lp" ? "propane" : "natural gas"}` : "Fuel: not answered",
    answers.gasDistance ? `Gas distance: ${gasDistanceLabel(answers.gasDistance)}` : "Gas distance: not answered",
    `Panel distance: ${distanceLabel}`,
    answers.pad ? `Pad: ${answers.pad}` : "Pad: not answered",
    answers.trenching ? `Trench: ${answers.trenching}` : "Trench: not answered",
  ]

  return {
    generatorKw: quote.portable ? null : (quote.active?.unitKw ?? null),
    generatorLabel: generatorLabel(answers, quote),
    atsAmps: ats.amps,
    atsCount: ats.count,
    atsLabel: ats.label,
    generatorBreakerAmps: quote.portable ? null : generatorGear(quote.active?.unitKw ?? null).breakerAmps,
    panelDistanceFt: distanceFt,
    panelDistanceLabel: distanceLabel,
    siteSummary,
    lines,
  }
}

function serviceLabel(amps: ServiceAmps): string {
  if (amps === "400") return "400A / dual 200A"
  if (amps === "unsure") return "not sure"
  return `${amps}A`
}

export function remainingPullList(lines: TakeoffLine[], onTruck: ReadonlySet<string>): TakeoffLine[] {
  return lines.filter((entry) => !onTruck.has(entry.id))
}

export const TAKEOFF_CHECK_KEY = "turn2-takeoff-truck-v2"

export interface TakeoffCheckRecord {
  name: string
  quantity: number
  unit: string
}

export function reconcileTakeoffChecks(
  lines: TakeoffLine[],
  saved: Record<string, TakeoffCheckRecord> | null | undefined,
): Set<string> {
  const next = new Set<string>()
  if (!saved) return next
  for (const entry of lines) {
    const previous = saved[entry.id]
    if (previous && previous.name === entry.name && previous.quantity === entry.quantity && previous.unit === entry.unit) {
      next.add(entry.id)
    }
  }
  return next
}

export function takeoffCheckSnapshot(lines: TakeoffLine[], onTruck: ReadonlySet<string>): Record<string, TakeoffCheckRecord> {
  const items: Record<string, TakeoffCheckRecord> = {}
  for (const entry of lines) {
    if (onTruck.has(entry.id)) items[entry.id] = { name: entry.name, quantity: entry.quantity, unit: entry.unit }
  }
  return items
}

export function clearTakeoffChecks(): void {
  try {
    localStorage.removeItem(TAKEOFF_CHECK_KEY)
    localStorage.removeItem("turn2-takeoff-truck-v1")
  } catch {
    // Private mode can refuse storage.
  }
}

export function buildTakeoffMessage(sheet: TakeoffSheet, onTruck: ReadonlySet<string>, address?: string): string {
  const remaining = remainingPullList(sheet.lines, onTruck)
  const lines = [
    "Turn 2 Electric tech takeoff",
    address ? address : "",
    sheet.generatorLabel,
    sheet.atsLabel,
    `Panel distance: ${sheet.panelDistanceLabel} (${sheet.panelDistanceFt} ft)`,
    "",
    "Still to pull:",
    ...(remaining.length === 0 ? ["Nothing left. The truck is loaded."] : remaining.map((entry) => `• ${entry.quantity} ${entry.unit} ${entry.name}`)),
    "",
    `Already on truck: ${onTruck.size} of ${sheet.lines.length}`,
    `Rules: ${TAKEOFF_RULE_TAG}`,
  ]
  return lines.filter((entry, index) => entry !== "" || index === 5 || index === lines.length - 3).join("\n")
}
