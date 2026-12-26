/**
 * What `follow` gives back: a part like any other, and a few things for you.
 *
 * @example
 * ```ts
 * const account: Followed<string> = follow({ source, id, each });
 * ```
 */
export type Followed<Id extends string> = {
  /** Asked again, it tries again whatever did not start: everything of somebody, or what is optional in their Dawn. */
  start: () => Promise<void>;
  dispose: () => Promise<void>;
  /** Whose parts are up. */
  now: () => Id | null;
  /** Calls `listener` whenever `now()` is somebody else, or nobody. Gives back what ends it. In React: `useSyncExternalStore(account.subscribe, account.now)`. */
  subscribe: (listener: () => void) => () => void;
  /** Resolves when nothing is on its way any more. For tests. */
  flush: () => Promise<void>;
};
