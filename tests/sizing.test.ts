import { describe, expect, it } from "vitest"
import { ADDONS } from "../src/lib/catalog.ts"
import { buildQuote } from "../src/lib/quote.ts"
import { planStandby } from "../src/lib/sizing.ts"
import { answered } from "./helpers.ts"

describe("NEC 702.4 sizing and load shed", () => {
  it("sizes a small gas home to 14 kW with no load shed", () => {
    const plan = planStandby(answered(), "kohler")
    expect(plan).toMatchObject({
      unitKw: 14,
      unitName: "14kW Kohler Air Cooled Turnkey Install (100A/200A)",
      cooling: "air",
      baseKw: 14,
      fullLoadKw: 14,
      loadShedRequired: false,
      liquidRequired: false,
      sheds: [],
    })
    expect(plan?.explanations.join(" ")).toContain("NEC 702.4")
  })

  it("steps a 2,000–3,000 sq ft home to the 20 kW Kohler and the 22 kW Generac", () => {
    const answers = answered({ sqft: "2000_3000" })
    expect(planStandby(answers, "kohler")?.unitKw).toBe(20)
    expect(planStandby(answers, "generac")).toMatchObject({
      unitKw: 22,
      unitName: "22kW Generac Air Cooled Turnkey Install",
    })
  })

  it("sheds the EV and keeps the hot tub when a 26 kW air-cooled unit is full", () => {
    const plan = planStandby(
      answered({ sqft: "2000_3000", evCharger: true, hotTub: true }),
      "kohler",
    )
    expect(plan).toMatchObject({
      unitKw: 26,
      cooling: "air",
      fullLoadKw: 33.2,
      managedKw: 26,
      loadShedRequired: true,
    })
    expect(plan?.sheds.map((shed) => shed.id)).toEqual(["ev"])
    expect(plan?.sheds[0]?.reason).toContain("rating")
    const quote = buildQuote(answered({ sqft: "2000_3000", evCharger: true, hotTub: true }))
    expect(quote.lines.find((entry) => entry.id === "load-shed-kohler")).toMatchObject({
      name: ADDONS.kohlerSac60.name,
      quantity: 1,
      amountCents: 30_000,
    })
  })

  it("requires a load-shed module per extra A/C when there are 3 or more, even if the kilowatts fit", () => {
    const kohler = planStandby(answered({ acCount: 3 }), "kohler")
    expect(kohler).toMatchObject({ unitKw: 14, fullLoadKw: 24, managedKw: 14, loadShedRequired: true })
    expect(kohler?.sheds).toHaveLength(2)
    expect(kohler?.explanations.join(" ")).toContain("Three or more")

    const generac = buildQuote(answered({ acCount: 3, brand: "generac" }))
    expect(generac.lines.find((entry) => entry.id === "load-shed-generac-50")).toMatchObject({
      name: ADDONS.generacSmm50.name,
      quantity: 2,
      unitCents: 27_500,
      amountCents: 55_000,
    })
  })

  it("moves to liquid-cooled when essential load exceeds that brand's air-cooled ceiling", () => {
    const answers = answered({ sqft: "3000_4500", electricWaterHeater: true })
    const kohler = planStandby(answers, "kohler")
    const generac = planStandby(answers, "generac")
    expect(kohler).toMatchObject({
      essentialKw: 26.5,
      liquidRequired: true,
      cooling: "liquid",
      unitKw: 30,
      unitName: "30kW Kohler Liquid Cooled (Electrical Only)",
      electricalOnly: true,
    })
    expect(generac).toMatchObject({
      liquidRequired: false,
      cooling: "air",
      unitKw: 28,
      unitName: "28kW Generac Air Cooled Turnkey Install",
    })
  })

  it("uses liquid-cooled for electric heat and sheds heat if a smaller air-cooled unit is forced", () => {
    const answers = answered({ electricFurnace: true })
    expect(planStandby(answers, "kohler")).toMatchObject({
      essentialKw: 29,
      cooling: "liquid",
      unitKw: 30,
      heatNotCovered: false,
      sheds: [],
    })
    expect(planStandby(answers, "generac")?.unitKw).toBe(38)

    const forced = planStandby(answers, "kohler", { cooling: "air", kw: 26 })
    expect(forced?.heatNotCovered).toBe(true)
    expect(forced?.sheds.map((shed) => shed.id)).toContain("furnace")
    const quote = buildQuote(answered({ electricFurnace: true, coolingOverride: "air", kwOverride: 26 }))
    expect(quote.lines.find((entry) => entry.id === "load-shed-kohler")?.quantity).toBe(1)
    expect(quote.warnings.join(" ")).toContain("Electric heat")
  })
})

describe("field walkthrough total", () => {
  it("prices a 2,000–3,000 sq ft 400A home with an electric range and EV at $19,950", () => {
    const quote = buildQuote(
      answered({
        sqft: "2000_3000",
        serviceAmps: "400",
        municipality: "raleigh",
        acCount: 2,
        electricRange: true,
        evCharger: true,
        gasDistance: "16_25",
        electricalRun: "16_30",
        trenching: "1_25",
        pad: "precast",
      }),
    )
    expect(quote.active?.unitKw).toBe(26)
    expect(quote.lines.find((entry) => entry.id === "package")?.amountCents).toBe(1_725_000)
    expect(quote.lines.find((entry) => entry.id === "dual-ats")?.amountCents).toBe(135_000)
    expect(quote.lines.find((entry) => entry.id === "load-shed-kohler")).toMatchObject({
      quantity: 2,
      amountCents: 60_000,
      detail: expect.stringContaining("Electric range"),
    })
    expect(quote.lines.find((entry) => entry.id === "gas-extra")?.amountCents).toBe(15_000)
    expect(quote.lines.find((entry) => entry.id === "trench")?.amountCents).toBe(37_500)
    expect(quote.lines.find((entry) => entry.id === "raleigh")?.amountCents).toBe(45_000)
    expect(quote.discountCents).toBe(172_500)
    expect(quote.taxCents).toBe(0)
    expect(quote.totalCents).toBe(1_995_000)
    expect(quote.cardFeeCents).toBe(79_800)
  })
})

describe("400A dual ATS and 100A service upgrade", () => {
  it("adds the Kohler second ATS on 400A service and the Generac switch on Generac", () => {
    const kohler = buildQuote(answered({ serviceAmps: "400" }))
    expect(kohler.active?.dualAtsRequired).toBe(true)
    expect(kohler.lines.find((entry) => entry.id === "dual-ats")).toMatchObject({
      name: ADDONS.kohlerAts.name,
      amountCents: 135_000,
    })
    expect(kohler.warnings.join(" ")).toContain("two 200A")

    const generac = buildQuote(answered({ serviceAmps: "400", brand: "generac" }))
    expect(generac.lines.find((entry) => entry.id === "dual-ats")).toMatchObject({
      name: ADDONS.generacAts.name,
      amountCents: 118_000,
    })

    const normal = buildQuote(answered({ serviceAmps: "200" }))
    expect(normal.lines.find((entry) => entry.id === "dual-ats")).toBeUndefined()

    const unsure = buildQuote(answered({ serviceAmps: "unsure" }))
    expect(unsure.lines.find((entry) => entry.id === "dual-ats")).toBeUndefined()
    expect(unsure.warnings.join(" ")).toContain("not confirmed")

    const portable = buildQuote(answered({ serviceAmps: "400", brand: "portable" }))
    expect(portable.lines.find((entry) => entry.id === "dual-ats")).toBeUndefined()
    expect(portable.warnings.join(" ")).toContain("does not feed both")
  })

  it("adds a 200A service upgrade only when a 100A home needs more than 14 kW", () => {
    const small = buildQuote(answered({ serviceAmps: "100" }))
    expect(small.active?.serviceUpgradeRequired).toBe(false)
    expect(small.lines.find((entry) => entry.id === "service-upgrade")).toBeUndefined()

    const larger = buildQuote(answered({ sqft: "2000_3000", serviceAmps: "100" }))
    expect(larger.lines.find((entry) => entry.id === "service-upgrade")).toMatchObject({
      name: ADDONS.serviceUpgrade200.name,
      amountCents: 150_000,
    })

    const pickedSmall = buildQuote(answered({ sqft: "2000_3000", serviceAmps: "100", kwOverride: 14 }))
    expect(pickedSmall.active?.unitKw).toBe(14)
    expect(pickedSmall.lines.find((entry) => entry.id === "service-upgrade")).toBeUndefined()
  })
})
