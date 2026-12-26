/**
 * Where a server listens. Without a `host`, it is reached from everywhere.
 *
 * @example
 * ```ts
 * const onlyFromHere: Address = { port: 3000, host: "127.0.0.1" };
 * ```
 */
export type Address = number | { port: number; host?: string };
