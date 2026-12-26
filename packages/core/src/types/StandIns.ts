import type { StandIn } from "src/types/StandIn";

/**
 * Stand-ins for some of the parts, by their names.
 *
 * @example
 * ```ts
 * const mocks: StandIns<{ perk: Perk; session: Anchor }> = { perk: createTestPerk() };
 * ```
 */
export type StandIns<Parts> = { [Name in keyof Parts]?: StandIn<Parts[Name]> };
