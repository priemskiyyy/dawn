import type { Status } from "src/types/Status";

/**
 * What `start` resolves with: an app that nobody has to wait for any more. So a `match` over it needs three cases.
 *
 * @example
 * ```ts
 * const now: Answer = await app.start();
 *
 * if (now.status === "failed") {
 *   console.log(now.problems);
 * }
 * ```
 */
export type Answer<Name extends string = string> = Exclude<
  Status<Name>,
  { status: "idle" | "starting" }
>;
