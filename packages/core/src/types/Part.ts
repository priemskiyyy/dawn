/**
 * Anything that starts and ends. Both may be missing, and both are called without arguments.
 *
 * It is up when what `start` gives back is there: at once, or when the promise resolves.
 *
 * @example
 * ```ts
 * const database: Part = {
 *   start: () => sql`select 1`,
 *   dispose: () => sql.end(),
 * };
 * ```
 */
export type Part = { start?: () => unknown; dispose?: () => unknown };
