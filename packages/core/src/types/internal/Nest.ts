import type { Duration } from "src/types/Duration";

/** What a part with parts of its own says to the Dawn around it: another Dawn, and what `follow` gives back. It can come from another copy of this package. What takes no time is over without a promise. */
export type Nest = {
  /** Rejects when it does not start. `comeUp` hears of it whenever everything in there is up, also when that was too late. */
  start: (comeUp: () => void) => Promise<void> | undefined;
  /** Ends whatever is in there, also in the middle of a start. Without a time, whoever is around looks at the clock. Answers what did not end well, and never rejects. */
  end: (within?: Duration) => unknown[] | Promise<unknown[]>;
  /** The time is over: whatever is left is told to go at once. Answers who that was. `outside` is for whom all of it waited, because then nobody in there is to blame. */
  abandon: (within: Duration, outside: string[]) => string[];
  /** Whom it waits for. */
  listWaiting: () => string[];
};
