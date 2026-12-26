/**
 * How long something takes.
 *
 * @example
 * ```ts
 * const gap: Duration = "3d";
 * ```
 */
export type Duration = `${number}${"ms" | "s" | "m" | "h" | "d"}`;
