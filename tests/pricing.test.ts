import { describe, expect, it } from "vitest"
import source from "../data/turn2-generator-pricing.json" with { type: "json" }
import { ADDONS, GENERATORS, RALEIGH_PERMIT_FEE } from "../src/lib/catalog.ts"
import { toCents } from "../src/lib/money.ts"
import { buildQuote } from "../src/lib/quote.ts"
import { gasExtraBlocks } from "../src/lib/site.ts"
import { answered } from "./helpers.ts"

interface SourceUnit {
  kw: number
  name: string
  catalog_price: number
}

interface SourceNamed {
  name: string
  price?: number
  real_quote?: number
  full_raleigh_fee?: number
}

describe("catalog matches the Service Fusion extract", () => {
  it("uses the turnkey catalog prices and names", () => {
    const groups: Array<[SourceUnit[], { name: string; price: number; kw: number }[]]> = [
      [source.turnkey_standby.kohler_air_cooled, GENERATORS.kohler.air],
      [source.turnkey_standby.kohler_liquid_cooled, GENERATORS.kohler.liquid],
      [source.turnkey_standby.generac_air_cooled, GENERATORS.generac.air],
      [source.turnkey_standby.generac_liquid_cooled, GENERATORS.generac.liquid],
    ]
    for (const [expected, actual] of groups) {
      expect(actual.map((unit) => unit.name)).toEqual(expected.map((unit) => unit.name))
      expect(actual.map((unit) => unit.price)).toEqual(expected.map((unit) => unit.catalog_price))
      expect(actual.map((unit) => unit.kw)).toEqual(expected.map((unit) => unit.kw))
    }
  })

  it("uses the add-on prices, the $1,000 Kohler warranty quote, and the Raleigh upcharge", () => {
    const priced = [
      ...source.electrical_and_ats_addons,
      ...source.gas_and_site_addons,
      ...source.portable_interlock,
      ...source.warranties_and_options,
    ] as SourceNamed[]
    const byName = new Map(priced.filter((item) => item.price != null).map((item) => [item.name, item]))

    expect(byName.get(ADDONS.kohlerAts.name)?.price).toBe(1350)
    expect(byName.get(ADDONS.generacAts.name)?.price).toBe(1180)
    expect(byName.get(ADDONS.serviceUpgrade200.name)?.price).toBe(1500)
    expect(byName.get(ADDONS.kohlerSac60.name)?.price).toBe(300)
    expect(byName.get(ADDONS.generacSmm50.name)?.price).toBe(275)
    expect(byName.get(ADDONS.generacSmm100.name)?.price).toBe(550)
    expect(byName.get(ADDONS.gasNg.name)?.price).toBe(1500)
    expect(byName.get(ADDONS.gasLp.name)?.price).toBe(1250)
    expect(byName.get(ADDONS.gasExtra.name)?.price).toBe(150)
    expect(byName.get(ADDONS.meter.name)?.price).toBe(325)
    expect(byName.get(ADDONS.trenchShort.name)?.price).toBe(375)
    expect(byName.get(ADDONS.trenchLong.name)?.price).toBe(600)
    expect(byName.get(ADDONS.pad.name)?.price).toBe(1000)
    expect(byName.get(ADDONS.portable30.name)?.price).toBe(850)
    expect(byName.get(ADDONS.portable50.name)?.price).toBe(1200)
    expect(byName.get(ADDONS.surge.name)?.price).toBe(350)
    expect(byName.get(ADDONS.emp.name)?.price).toBe(595)
    expect(byName.get(ADDONS.kohlerMonitorHardwired.name)?.price).toBe(135)
    expect(byName.get(ADDONS.kohlerMonitorCellular.name)?.price).toBe(399)
    expect(byName.get(ADDONS.kohlerColdWeather.name)?.price).toBe(650)
    expect(byName.get(ADDONS.generacWarranty10.name)?.price).toBe(1100)
    expect(byName.get(ADDONS.raleigh.name)?.price).toBe(450)
    expect(byName.get(ADDONS.raleigh.name)?.full_raleigh_fee).toBe(725)
    expect(RALEIGH_PERMIT_FEE).toBe(725)
    expect(byName.get("Kohler 10-Year Extended Warranty")?.real_quote).toBe(1000)
    expect(ADDONS.kohlerWarranty10.price).toBe(1000)
    expect(source.standard_discount_pct).toBe(10)
    expect(source.card_processing_fee_pct).toBe(4)
    expect(source.license).toBe("NC Electrical License #34860")
  })

  it("keeps cent conversion exact for the fractional catalog prices", () => {
    expect(toCents(17150.99)).toBe(1_715_099)
    expect(toCents(19085.25)).toBe(1_908_525)
    expect(toCents(8575.55)).toBe(857_555)
  })
})

describe("gas footage and trenching", () => {
  it("bills nothing extra within 15 ft and $150 per started 10 ft after that", () => {
    expect(gasExtraBlocks("le_15")).toMatchObject({ blocks: 0, needsReview: false })
    expect(gasExtraBlocks("16_25")).toMatchObject({ blocks: 1, needsReview: false })
    expect(gasExtraBlocks("26_35")).toMatchObject({ blocks: 2, needsReview: false })
    expect(gasExtraBlocks("36_50")).toMatchObject({ blocks: 4, billedThroughFt: 50 })
    expect(gasExtraBlocks("50_plus")).toMatchObject({ blocks: 4, needsReview: true })
  })

  it("prices natural gas, propane, extra footage, trenching, the meter, and the pad", () => {
    const natural = buildQuote(answered({ gasDistance: "16_25", trenching: "1_25" }))
    expect(natural.lines.find((entry) => entry.id === "gas-base")).toMatchObject({
      name: "Natural Gas Installation (up to 15ft)",
      amountCents: 150_000,
    })
    expect(natural.lines.find((entry) => entry.id === "gas-extra")).toMatchObject({
      name: "Additional Gas Run Footage (per 10ft over 15ft)",
      quantity: 1,
      amountCents: 15_000,
    })
    expect(natural.lines.find((entry) => entry.id === "trench")).toMatchObject({
      name: "Trenching Fee (1-25ft)",
      amountCents: 37_500,
    })

    const propane = buildQuote(
      answered({
        fuel: "lp",
        gasDistance: "26_35",
        trenching: "over_25",
        meterUpgrade: "yes",
        pad: "custom",
      }),
    )
    expect(propane.lines.find((entry) => entry.id === "gas-base")?.amountCents).toBe(125_000)
    expect(propane.lines.find((entry) => entry.id === "gas-extra")).toMatchObject({ quantity: 2, amountCents: 30_000 })
    expect(propane.lines.find((entry) => entry.id === "trench")).toMatchObject({
      name: "Trenching Fee (Extended >25ft)",
      amountCents: 60_000,
    })
    expect(propane.lines.find((entry) => entry.id === "meter")).toMatchObject({
      name: "2lb Gas Meter Upgrade Prep",
      amountCents: 32_500,
    })
    expect(propane.lines.find((entry) => entry.id === "pad")).toMatchObject({
      name: "Custom Concrete Generator Pad (vs standard precast)",
      amountCents: 100_000,
    })

    const review = buildQuote(answered({ gasDistance: "50_plus" }))
    expect(review.gasNeedsReview).toBe(true)
    expect(review.lines.find((entry) => entry.id === "gas-extra")?.quantity).toBe(4)
    expect(review.warnings.join(" ")).toContain("$150")

    const unsure = buildQuote(answered({ meterUpgrade: "unsure", pad: "precast" }))
    expect(unsure.lines.find((entry) => entry.id === "meter")).toBeUndefined()
    expect(unsure.lines.find((entry) => entry.id === "pad-included")?.name).toBe("Standard Precast Generator Pad (Included)")
    expect(unsure.warnings.join(" ")).toContain("$325")
  })
})

describe("discount and tax", () => {
  it("takes 10% off the generator package only and does not tax a turnkey standby", () => {
    const quote = buildQuote(
      answered({
        sqft: "2000_3000",
        serviceAmps: "400",
        gasDistance: "le_15",
        surge: true,
      }),
    )
    const packageCents = quote.lines.find((entry) => entry.id === "package")?.amountCents
    expect(packageCents).toBe(1_715_099)
    expect(quote.discountCents).toBe(171_510)
    expect(quote.lines.find((entry) => entry.id === "discount")).toMatchObject({
      name: "10% Generator Discount",
      amountCents: -171_510,
    })
    const gas = quote.lines.find((entry) => entry.id === "gas-base")?.amountCents ?? 0
    const ats = quote.lines.find((entry) => entry.id === "dual-ats")?.amountCents ?? 0
    const surge = quote.lines.find((entry) => entry.id === "surge")?.amountCents ?? 0
    expect(quote.subtotalCents).toBe((packageCents ?? 0) + gas + ats + surge)
    expect(quote.taxCents).toBe(0)
    expect(quote.taxMode).toBe("NON")
    expect(quote.totalCents).toBe(quote.subtotalCents - quote.discountCents)
    expect(quote.cardFeeCents).toBe(Math.round(quote.totalCents * 4 / 100))
    expect(quote.taxNote).toContain("NON")
  })

  it("charges 7.5% on portable equipment after the discount and leaves the permit untaxed", () => {
    const plain = buildQuote(answered({ brand: "portable", portableAmps: 50, fuel: "natural_gas" }))
    expect(plain.lines.find((entry) => entry.id === "gas-base")).toBeUndefined()
    expect(plain.lines.find((entry) => entry.id === "package")?.name).toBe(
      "50A Portable Generator Plug Install (Inlet + 25ft Cord + Permit)",
    )
    expect(plain.discountCents).toBe(12_000)
    expect(plain.taxCents).toBe(8_100)
    expect(plain.totalCents).toBe(120_000 - 12_000 + 8_100)

    const withCity = buildQuote(answered({ brand: "portable", portableAmps: 50, municipality: "raleigh" }))
    expect(withCity.lines.find((entry) => entry.id === "raleigh")?.amountCents).toBe(45_000)
    expect(withCity.taxCents).toBe(8_100)
    expect(withCity.totalCents).toBe(165_000 - 12_000 + 8_100)
    expect(withCity.lines.find((entry) => entry.id === "raleigh")?.detail).toContain("$725")
    expect(withCity.lines.find((entry) => entry.id === "raleigh")?.detail).toContain("$450")

    const withSurge = buildQuote(answered({ brand: "portable", portableAmps: 30, surge: true, fuel: null, gasDistance: null }))
    expect(withSurge.discountCents).toBe(8_500)
    expect(withSurge.taxCents).toBe(8_363)
    expect(withSurge.totalCents).toBe(85_000 + 35_000 - 8_500 + 8_363)
    expect(withSurge.lines.find((entry) => entry.id === "dual-ats")).toBeUndefined()
  })
})
