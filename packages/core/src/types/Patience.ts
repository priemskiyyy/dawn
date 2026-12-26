import type { Duration } from "src/types/Duration";

/**
 * How long the app waits for a part, and what happens then. One of the two, and never both.
 *
 * @example
 * ```ts
 * const needed: Patience = { within: "5s" };
 * const nice: Patience = { optional: "500ms" };
 * ```
 */
export type Patience =
  | {
      /** The app cannot go on without it. After this long it counts as failed. `"10s"` if you say nothing. */
      within?: Duration;
      optional?: never;
    }
  | {
      /** The app waits for it so long, and goes on without it. It may still come up later. `"0s"` is no waiting at all. */
      optional: Duration;
      within?: never;
    };
