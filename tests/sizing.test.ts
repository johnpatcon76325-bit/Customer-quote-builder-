import { describe, expect, it } from "vitest"
import { ADDONS, RESIDENTIAL_KW, resolveCatalogUnit } from "../src/lib/catalog.ts"
import { toCents } from "../src/lib/money.ts"
import { buildQuote } from "../src/lib/quote.ts"
import { planStandby } from "../src/lib/sizing.ts"
import { answered } from "./helpers.ts"

describe("NEC 702.4 sizing and load shed", () => {
  it("sizes a small gas home to 18 kW with no load shed", () => {
    const plan = planStandby(answered(), "kohler")
    expect(plan).toMatchObject({
      unitKw: 18,
      cooling: "air",
      baseKw: 14,
      fullLoadKw: 14,
      loadShedRequired: false,
      liquidRequired: false,
      sheds: [],
    })
    expect(plan?.explanations.join(" ")).toContain("NEC 702.4")
    expect(planStandby(answered(), "generac")).toMatchObject({
      unitKw: 18,
      unitName: "18kW Generac Air Cooled Turnkey Install",
      catalogPrice: 14000,
    })
  })

  it("steps a 2,000–3,000 sq ft home to 20 kW", () => {
    const answers = answered({ sqft: "2000_3000" })
    expect(planStandby(answers, "kohler")?.unitKw).toBe(20)
    expect(planStandby(answers, "generac")?.unitKw).toBe(20)
  })

  it("lands typical homes on 20, 24, or 26 kW", () => {
    expect(planStandby(answered({ sqft: "2000_3000", electricRange: true }), "kohler")?.unitKw).toBe(26)
    expect(planStandby(answered({ sqft: "2000_3000", electricWaterHeater: true }), "kohler")?.unitKw).toBe(26)
    expect(planStandby(answered({ sqft: "3000_4500" }), "kohler")?.unitKw).toBe(24)
    expect(planStandby(answered({ sqft: "2000_3000", electricRange: true, electricDryer: true }), "generac")?.unitKw).toBe(26)
    expect(planStandby(answered({ sqft: "2000_3000", electricRange: true }), "kohler")?.unitKw).not.toBe(48)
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
    expect(kohler).toMatchObject({ unitKw: 18, fullLoadKw: 24, managedKw: 14, loadShedRequired: true })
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

  it("recommends 48 kW only when the essential load is above 26 kW", () => {
    const large = answered({ sqft: "4500_plus", electricFurnace: true, electricWaterHeater: true, electricRange: true })
    const kohler = planStandby(large, "kohler")
    const generac = planStandby(large, "generac")
    expect(kohler).toMatchObject({
      essentialKw: 45.5,
      liquidRequired: true,
      cooling: "liquid",
      unitKw: 48,
      unitName: "48kW Kohler Liquid Cooled Turnkey Install",
      catalogPrice: 36720,
    })
    expect(generac).toMatchObject({
      liquidRequired: true,
      cooling: "liquid",
      unitKw: 48,
    })

    const barelyOver = planStandby(answered({ sqft: "3000_4500", electricWaterHeater: true }), "kohler")
    expect(barelyOver).toMatchObject({
      essentialKw: 26.5,
      liquidRequired: true,
      cooling: "liquid",
      unitKw: 48,
    })
  })

  it("uses 48 kW for electric heat that will not fit a 26 kW unit, and sheds heat if a smaller size is forced", () => {
    const answers = answered({ electricFurnace: true })
    expect(planStandby(answers, "kohler")).toMatchObject({
      essentialKw: 29,
      cooling: "liquid",
      unitKw: 48,
      heatNotCovered: false,
      sheds: [],
    })
    expect(planStandby(answers, "generac")?.unitKw).toBe(48)

    const forced = planStandby(answers, "kohler", { cooling: "air", kw: 26 })
    expect(forced?.heatNotCovered).toBe(true)
    expect(forced?.sheds.map((shed) => shed.id)).toContain("furnace")
    const quote = buildQuote(answered({ electricFurnace: true, coolingOverride: "air", kwOverride: 26 }))
    expect(quote.lines.find((entry) => entry.id === "load-shed-kohler")?.quantity).toBe(1)
    expect(quote.warnings.join(" ")).toContain("Electric heat")
  })

  it("lets the customer select every home size and prices it from the catalog", () => {
    for (const brand of ["kohler", "generac"] as const) {
      for (const kw of RESIDENTIAL_KW) {
        const quote = buildQuote(answered({ sqft: "2000_3000", brand, kwOverride: kw }))
        const resolved = resolveCatalogUnit(brand, kw)
        expect(quote.active?.unitKw).toBe(kw)
        expect(quote.lines.find((entry) => entry.id === "package")).toMatchObject({
          name: resolved.unit.name,
          amountCents: toCents(resolved.unit.price),
        })
      }
    }
  })

  it("uses existing catalog prices when a brand has no line for that size", () => {
    expect(resolveCatalogUnit("generac", 18)).toMatchObject({
      exact: true,
      unit: { kw: 18, price: 14000, name: "18kW Generac Air Cooled Turnkey Install" },
    })
    expect(resolveCatalogUnit("kohler", 18)).toMatchObject({
      exact: false,
      unit: { kw: 20, price: 17150.99 },
    })
    expect(resolveCatalogUnit("kohler", 18).note).toContain("no Kohler catalog price")
    expect(resolveCatalogUnit("kohler", 24)).toMatchObject({
      exact: false,
      unit: { kw: 26, price: 17250 },
    })
    expect(resolveCatalogUnit("generac", 20)).toMatchObject({
      exact: false,
      unit: { kw: 22, price: 15400 },
    })
    expect(resolveCatalogUnit("generac", 48)).toMatchObject({
      exact: false,
      unit: { kw: 45, price: 24300 },
    })
    expect(resolveCatalogUnit("kohler", 48)).toMatchObject({
      exact: true,
      unit: { kw: 48, price: 36720 },
    })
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

  it("adds a 200A service upgrade only when a 100A home needs more than 18 kW", () => {
    const small = buildQuote(answered({ serviceAmps: "100" }))
    expect(small.active?.unitKw).toBe(18)
    expect(small.active?.serviceUpgradeRequired).toBe(false)
    expect(small.lines.find((entry) => entry.id === "service-upgrade")).toBeUndefined()

    const larger = buildQuote(answered({ sqft: "2000_3000", serviceAmps: "100" }))
    expect(larger.lines.find((entry) => entry.id === "service-upgrade")).toMatchObject({
      name: ADDONS.serviceUpgrade200.name,
      amountCents: 150_000,
    })

    const pickedSmall = buildQuote(answered({ sqft: "2000_3000", serviceAmps: "100", kwOverride: 18 }))
    expect(pickedSmall.active?.unitKw).toBe(18)
    expect(pickedSmall.lines.find((entry) => entry.id === "service-upgrade")).toBeUndefined()
  })
})
