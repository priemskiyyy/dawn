/**
 * What one part is now. `waits` is for what it needs, or for `start`.
 *
 * @example
 * ```ts
 * const isThere = (status: PartStatus) => status === "up";
 * ```
 */
export type PartStatus = "waits" | "starting" | "up" | "failed" | "ended";
