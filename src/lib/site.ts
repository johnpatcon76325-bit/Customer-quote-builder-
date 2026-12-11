import { GAS_BASE_FT, GAS_BLOCK_FT } from "./catalog.ts"
import type { GasDistance, Trenching } from "./types.ts"

/**
 * Extra gas is billed per started 10 ft past the 15 ft base, using the top of
 * the range the homeowner picked. 36–50 ft is 35 ft over the base, which is
 * four 10 ft sections. Over 50 ft includes those four sections and is flagged
 * for a photo check before more sections are added.
 */
export function gasExtraBlocks(distance: GasDistance): {
  blocks: number
  billedThroughFt: number
  needsReview: boolean
} {
  const topOfRange: Record<GasDistance, number> = {
    le_15: GAS_BASE_FT,
    "16_25": 25,
    "26_35": 35,
    "36_50": 50,
    "50_plus": 50,
  }
  const billedThroughFt = topOfRange[distance]
  const overage = Math.max(0, billedThroughFt - GAS_BASE_FT)
  const blocks = overage === 0 ? 0 : Math.ceil(overage / GAS_BLOCK_FT)
  return { blocks, billedThroughFt, needsReview: distance === "50_plus" }
}

export function trenchingCentsReady(trenching: Trenching): "none" | "short" | "long" {
  if (trenching === "1_25") return "short"
  if (trenching === "over_25") return "long"
  return "none"
}
