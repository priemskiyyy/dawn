import type { Overlooked } from "src/types/internal/Overlooked";
import type { Part } from "src/types/Part";
import type { Source } from "src/types/Source";

/**
 * What `follow` takes.
 *
 * @example
 * ```ts
 * const options: FollowOptions<string | null, string> = {
 *   source: userId,
 *   id: (id) => id,
 *   each: (id) => ({ start: () => push.login(id), dispose: () => push.logout() }),
 * };
 * ```
 */
export type FollowOptions<State, Id extends string, P = Part> = {
  /** Where to look: `anchor.session`. */
  source: Source<State>;
  /** Who that is. `null` is nobody. `undefined` is not known yet, and changes nothing. */
  id: (state: State) => Id | null | undefined;
  /** What belongs to this one. It starts for them, and ends before the next one starts. */
  each: (id: Id) => P & Part & Overlooked<P>;
  /** They signed out, or somebody else came. Not when the app just ends. For what is stored on the device. */
  left?: (id: Id) => unknown;
  /** The app started, and nobody is there. For what an earlier run left behind, because a session can also end while the app is closed. */
  nobody?: () => unknown;
  /** Hears of everything that goes wrong after the start. Without it, the console does. */
  onError?: (error: unknown) => void;
};
