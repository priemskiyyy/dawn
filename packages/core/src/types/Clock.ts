/**
 * The time, for tests. `after` gives back what stops it. `createTestClock` of `/testing` makes one.
 *
 * @example
 * ```ts
 * const time = createTestClock();
 * const app = new Dawn({ parts, clock: time.clock });
 * ```
 */
export type Clock = {
  /** In milliseconds. Only differences count. */
  now: () => number;
  after: (length: number, run: () => void) => () => void;
};
