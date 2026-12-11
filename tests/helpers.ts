import { emptyAnswers, type Answers } from "../src/lib/types.ts"

export function answered(overrides: Partial<Answers> = {}): Answers {
  return {
    ...emptyAnswers(),
    sqft: "under_2000",
    serviceAmps: "200",
    panelLocation: "garage",
    municipality: "cary",
    acCount: 1,
    fuel: "natural_gas",
    gasDistance: "le_15",
    electricalRun: "le_15",
    trenching: "none",
    meterUpgrade: "no",
    pad: "precast",
    brand: "kohler",
    ...overrides,
  }
}
