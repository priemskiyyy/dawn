import type { Child } from "src/types/Child";
import type { Duration } from "src/types/Duration";
import type { Overlooked } from "src/types/internal/Overlooked";
import type { Part } from "src/types/Part";
import type { Patience } from "src/types/Patience";

/**
 * One line of the list: a part, what it needs, how long the app waits for it, and its provider.
 *
 * @example
 * ```ts
 * const session: Entry<Anchor, "silo"> = { part: anchor, needs: ["silo"], within: "5s" };
 * ```
 */
export type Entry<P, Name extends string> = {
  /** Anything with `start` and `dispose`. Without it, the line is only a provider. */
  part?: P & Part & Overlooked<P>;
  /** What has to be up before it starts, and stays up until it ended. */
  needs?: Name[];
  /** How long its end may take. Then nobody waits for it, and what it needs still ends in order. If you say nothing, it has whatever time the app has. */
  endsWithin?: Duration;
  // A method on purpose. An app is used with its names and without its instances in many places, such as `run(app)`, and with a property the compiler would refuse that.
  /** Its provider. The first in the list is the outermost, and what is needed is always further outside. */
  provide?(children: Child, part: P): Child;
} & Patience;
