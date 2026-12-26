/**
 * Something to look at, and to hear from when it changes: `anchor.session`, or a store of yours.
 *
 * @example
 * ```ts
 * const source: Source<SessionState> = anchor.session;
 * ```
 */
export type Source<State> = {
  get: () => State;
  /** Gives back what ends it. */
  subscribe: (listener: () => void) => () => void;
};
