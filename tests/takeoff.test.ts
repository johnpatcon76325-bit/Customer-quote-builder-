import { describe, expect, it } from "vitest"
import { buildQuote } from "../src/lib/quote.ts"
import {
  atsPlan,
  buildTakeoff,
  feederGauge,
  generatorGear,
  panelDistanceFeet,
  reconcileTakeoffChecks,
  remainingPullList,
  TAKEOFF_RULE_TAG,
} from "../src/lib/takeoff.ts"
import { answered } from "./helpers.ts"

describe("tech takeoff quantities", () => {
  it("uses generator size, ATS amperage, panel distance, and site answers", () => {
    const answers = answered({ brand: "kohler", electricalRun: "16_30", serviceAmps: "200" })
    const quote = buildQuote(answers)
    const sheet = buildTakeoff(answers, quote)
    expect(sheet.generatorKw).toBe(quote.active?.unitKw)
    expect(sheet.lines.find((entry) => entry.id === "generator")?.name).toContain(`${quote.active?.unitKw} kW`)
    expect(sheet.atsAmps).toBe(200)
    expect(sheet.atsCount).toBe(1)
    expect(sheet.panelDistanceFt).toBe(30)
    expect(sheet.lines.every((entry) => entry.rule.includes(TAKEOFF_RULE_TAG))).toBe(true)
  })

  it("lists liquid-tight, PVC, ATS, and wire by gauge for a 200A standby", () => {
    const answers = answered({ brand: "kohler", electricalRun: "le_15", serviceAmps: "200" })
    const sheet = buildTakeoff(answers, buildQuote(answers))
    const byId = Object.fromEntries(sheet.lines.map((entry) => [entry.id, entry]))
    expect(byId.ats?.quantity).toBe(1)
    expect(byId.flex?.quantity).toBe(10)
    expect(byId["flex-connectors"]?.quantity).toBe(4)
    expect(byId.pvc?.quantity).toBe(15)
    expect(byId["pvc-lb"]?.quantity).toBe(2)
    expect(byId["pvc-adapters"]?.quantity).toBe(4)
    expect(byId["pvc-couplings"]?.quantity).toBe(2)
    expect(byId["wire-hot"]?.name).toContain("3/0 AWG Cu")
    expect(byId["wire-hot"]?.quantity).toBe(75)
    expect(byId["wire-ground"]?.name).toContain("4 AWG Cu")
    expect(byId["wire-ground"]?.quantity).toBe(25)
  })

  it("doubles the ATS, conduit, and wire on a 400A service", () => {
    const answers = answered({ brand: "kohler", serviceAmps: "400", electricalRun: "31_50" })
    const quote = buildQuote(answers)
    const ats = atsPlan(answers, quote)
    expect(ats).toEqual({ amps: 200, count: 2, label: "Two 200A automatic transfer switches" })
    const sheet = buildTakeoff(answers, quote)
    const byId = Object.fromEntries(sheet.lines.map((entry) => [entry.id, entry]))
    expect(byId.ats?.quantity).toBe(2)
    expect(byId.flex?.quantity).toBe(20)
    expect(byId["flex-connectors"]?.quantity).toBe(8)
    expect(byId.pvc?.quantity).toBe(100)
    expect(byId["wire-hot"]?.quantity).toBe(360)
  })

  it("sizes a 100A service without an upgrade to 100A gear", () => {
    const answers = answered({ brand: "kohler", serviceAmps: "100", sqft: "under_2000", acCount: 1 })
    const quote = buildQuote(answers)
    expect(quote.active?.unitKw).toBe(18)
    expect(atsPlan(answers, quote).amps).toBe(100)
    expect(generatorGear(18)).toEqual({ breakerAmps: 80, hot: "4 AWG Cu", ground: "8 AWG Cu" })
    expect(feederGauge(100, false, 50)).toEqual({ hot: "3 AWG Cu", ground: "8 AWG Cu" })
    const sheet = buildTakeoff(answers, quote)
    expect(sheet.lines.find((entry) => entry.id === "wire-hot")?.name).toContain("3 AWG Cu")
    expect(sheet.lines.find((entry) => entry.id === "flex")?.name).toContain("1-1/2")
    expect(sheet.lines.find((entry) => entry.id === "ats")?.name).toBe("Kohler 100A automatic transfer switch")
    expect(sheet.generatorBreakerAmps).toBe(80)
    expect(sheet.lines.find((entry) => entry.id === "gen-breaker")?.name).toBe("80A generator output breaker")
  })

  it("sizes the generator breaker and output wire from the selected kW", () => {
    const twenty = answered({ brand: "kohler", sqft: "2000_3000", electricalRun: "le_15" })
    const twentySheet = buildTakeoff(twenty, buildQuote(twenty))
    expect(twentySheet.generatorKw).toBe(20)
    expect(twentySheet.lines.find((entry) => entry.id === "generator")?.name).toBe("20 kW Kohler air-cooled")
    expect(twentySheet.generatorBreakerAmps).toBe(100)
    expect(twentySheet.lines.find((entry) => entry.id === "gen-wire-hot")?.name).toContain("3 AWG Cu")

    const twentyFour = answered({ brand: "kohler", sqft: "3000_4500", electricalRun: "le_15" })
    const twentyFourSheet = buildTakeoff(twentyFour, buildQuote(twentyFour))
    expect(twentyFourSheet.generatorKw).toBe(24)
    expect(twentyFourSheet.lines.find((entry) => entry.id === "generator")?.name).toBe("24 kW Kohler air-cooled")
    expect(twentyFourSheet.generatorBreakerAmps).toBe(100)

    const fortyEight = answered({
      brand: "kohler",
      sqft: "4500_plus",
      electricFurnace: true,
      electricWaterHeater: true,
      electricalRun: "le_15",
    })
    const largeSheet = buildTakeoff(fortyEight, buildQuote(fortyEight))
    expect(largeSheet.generatorKw).toBe(48)
    expect(largeSheet.atsAmps).toBe(200)
    expect(largeSheet.generatorBreakerAmps).toBe(200)
    expect(largeSheet.lines.find((entry) => entry.id === "gen-breaker")?.name).toBe("200A generator output breaker")
    expect(largeSheet.lines.find((entry) => entry.id === "gen-wire-hot")?.name).toContain("3/0 AWG Cu")
    expect(generatorGear(26)).toEqual({ breakerAmps: 125, hot: "1 AWG Cu", ground: "6 AWG Cu" })
  })

  it("names a 100A Generac transfer switch from the planned amperage", () => {
    const answers = answered({ brand: "generac", serviceAmps: "100", sqft: "under_2000", acCount: 1 })
    const quote = buildQuote(answers)
    expect(atsPlan(answers, quote).amps).toBe(100)
    expect(buildTakeoff(answers, quote).lines.find((entry) => entry.id === "ats")?.name).toBe(
      "Generac 100A automatic transfer switch",
    )
  })

  it("builds a portable pull list and updates the remaining list live", () => {
    const answers = answered({ brand: "portable", portableAmps: 50, electricalRun: "16_30" })
    const sheet = buildTakeoff(answers, buildQuote(answers))
    expect(sheet.atsCount).toBe(0)
    expect(sheet.lines.some((entry) => entry.id === "portable-kit")).toBe(true)
    expect(sheet.lines.find((entry) => entry.id === "portable-inlet-wire")?.detail).toContain("Two hots and a neutral")
    expect(sheet.lines.find((entry) => entry.id === "portable-inlet-ground")?.name).toContain("10 AWG Cu")
    expect(sheet.lines.some((entry) => entry.id === "ats")).toBe(false)
    expect(panelDistanceFeet("16_30")).toBe(30)
    const remaining = remainingPullList(sheet.lines, new Set(["portable-kit", "ppe"]))
    expect(remaining.some((entry) => entry.id === "portable-kit")).toBe(false)
    expect(remaining.length).toBe(sheet.lines.length - 2)
  })

  it("drops saved truck checks when a line name or quantity changes", () => {
    const first = buildTakeoff(answered({ brand: "kohler", serviceAmps: "200", electricalRun: "le_15" }), buildQuote(answered({ brand: "kohler", serviceAmps: "200", electricalRun: "le_15" })))
    const saved = Object.fromEntries(first.lines.map((entry) => [entry.id, { name: entry.name, quantity: entry.quantity, unit: entry.unit }]))
    const nextAnswers = answered({ brand: "generac", serviceAmps: "400", electricalRun: "31_50" })
    const next = buildTakeoff(nextAnswers, buildQuote(nextAnswers))
    const kept = reconcileTakeoffChecks(next.lines, saved)
    expect(kept.has("ats")).toBe(false)
    expect(kept.has("wire-hot")).toBe(false)
    expect(remainingPullList(next.lines, kept).length).toBeGreaterThan(0)
  })
})
