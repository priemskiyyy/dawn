import type { Problem } from "src/types/Problem";

/**
 * What the app is now.
 *
 * - `idle`: nobody called `start` yet.
 * - `starting`: `waiting` says for what.
 * - `ready`: `without` are the optional parts that are not up. It gets shorter when they come late.
 * - `failed`: something needed did not start. `start` again is the retry.
 * - `ended`: for good.
 *
 * @example
 * ```ts
 * const now: Status = app.now();
 *
 * if (now.status === "ready") {
 *   console.log(now.without);
 * }
 * ```
 */
export type Status<Name extends string = string> =
  | { status: "idle" }
  | { status: "starting"; waiting: Name[] }
  | { status: "ready"; without: Name[] }
  | { status: "failed"; problems: Problem<Name>[] }
  | { status: "ended" };
