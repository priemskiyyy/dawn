import type { Clock } from "src/types/Clock";
import type { Entries } from "src/types/Entries";
import type { NameOf } from "src/types/NameOf";
import type { Problem } from "src/types/Problem";

/**
 * What `new Dawn` takes.
 *
 * @example
 * ```ts
 * const options: DawnOptions<{ silo: Silo }> = {
 *   parts: { silo: { part: silo } },
 *   onError: ({ part, error }) => flare.capture(error, { tags: { part } }),
 * };
 * ```
 */
export type DawnOptions<Parts> = {
  parts: Entries<Parts>;
  /** Hears of everything that goes wrong, also of what is optional and of what fails while the app ends. */
  // A method on purpose, as `provide` in `Entry`.
  onError?(problem: Problem<NameOf<Parts>> & { during: During }): void;
  /** For tests. */
  clock?: Clock;
};

type During = "start" | "dispose";
