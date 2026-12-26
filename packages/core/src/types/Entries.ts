import type { Entry } from "src/types/Entry";
import type { NameOf } from "src/types/NameOf";

/** Without a list of names, every name could be another one. */
type OtherThan<Name, Names> = string extends Name
  ? Names
  : Exclude<Names, Name>;

/**
 * The whole list. A part cannot need itself, nor a name that is not there.
 *
 * @example
 * ```ts
 * const parts: Entries<{ silo: Silo; session: Anchor }> = {
 *   silo: { part: silo },
 *   session: { part: anchor, needs: ["silo"] },
 * };
 * ```
 */
export type Entries<Parts> = {
  [Name in keyof Parts]: Entry<Parts[Name], OtherThan<Name, NameOf<Parts>>>;
};
