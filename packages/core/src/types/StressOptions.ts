import type { AttackOptions } from "src/types/AttackOptions";

/**
 * How much `stress` does.
 *
 * @example
 * ```ts
 * expect(await stress(createApp, { runs: 500, seed: 7 })).toEqual([]);
 * ```
 */
export type StressOptions = AttackOptions & {
  /** How often it starts your app, and `100` if you say nothing. Four parts have 78 pairs of things that can go wrong, and twelve have 666. */
  runs?: number;
  /** The same seed does the same again. Every finding names its own. */
  seed?: number;
};
