import type { RegisteredDawn } from "src/types/RegisteredDawn";

/**
 * What your app is now, with the names of its parts.
 *
 * @example
 * ```ts
 * const isWithout = (now: RegisteredStatus, name: string) =>
 *   now.status === "ready" && now.without.some((part) => part === name);
 * ```
 */
export type RegisteredStatus = ReturnType<RegisteredDawn["now"]>;
