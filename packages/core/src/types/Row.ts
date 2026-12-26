import type { PartStatus } from "src/types/PartStatus";

/**
 * What `explain` says about one part.
 *
 * @example
 * ```ts
 * const slow = app.explain().filter(({ isBlocking }) => isBlocking);
 * ```
 */
export type Row<Name extends string = string> = {
  part: Name;
  status: PartStatus;
  needs: Name[];
  isOptional: boolean;
  /** When its last attempt began, in milliseconds since the start of the app. */
  from: number | null;
  /** How many milliseconds that attempt took. `null` while it runs. */
  took: number | null;
  /** The app was ready only when this was up. Make these quicker, and nothing else. */
  isBlocking: boolean;
  /** Why it is not up, when there is something to say. */
  why: string | null;
};
