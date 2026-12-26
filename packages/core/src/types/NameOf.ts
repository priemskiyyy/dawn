/**
 * The names in a list of parts.
 *
 * @example
 * ```ts
 * type Name = NameOf<{ silo: Silo; session: Anchor }>; // "silo" | "session"
 * ```
 */
export type NameOf<Parts> = Extract<keyof Parts, string>;
