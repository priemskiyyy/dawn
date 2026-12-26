/**
 * What a stand-in needs to have in a test: everything that is public in the real one.
 *
 * @example
 * ```ts
 * const perk: StandIn<Perk> = createTestPerk();
 * ```
 */
export type StandIn<P> = { [Key in keyof P]: P[Key] };
