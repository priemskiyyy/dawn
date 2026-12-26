import type { Clock } from "src/types/Clock";

type Timer = { due: number; run: () => void };

// More than any chain of promises in here, and quick enough to do for every millisecond.
const TICKS = 60;

const ticks = async () => {
  for (let tick = 0; tick < TICKS; tick += 1) {
    await Promise.resolve();
  }
};

/**
 * A clock that a test moves. Nothing of Dawn waits for real time with it.
 *
 * @example
 * ```ts
 * const time = createTestClock();
 * const app = new Dawn({ parts, clock: time.clock });
 * const start = app.start();
 *
 * await time.pass(10_000);
 * expect((await start).status).toBe("failed");
 * ```
 */
export const createTestClock = () => {
  let now = 0;
  let timers: Timer[] = [];

  const clock: Clock = {
    now: () => now,
    after: (length, run) => {
      const timer = { due: now + length, run };

      timers.push(timer);

      return () => {
        timers = timers.filter((one) => one !== timer);
      };
    },
  };

  const findNext = (end: number) => {
    const [next] = timers
      .filter(({ due }) => due <= end)
      .sort((one, other) => one.due - other.due);

    return next;
  };

  /** Lets so many milliseconds pass, and everything that is due in them happen in its order. */
  const pass = async (length: number) => {
    const end = now + length;

    await ticks();

    for (let next = findNext(end); next !== undefined; next = findNext(end)) {
      const timer = next;

      timers = timers.filter((one) => one !== timer);
      now = Math.max(now, timer.due);
      timer.run();
      await ticks();
    }

    now = Math.max(now, end);
  };

  return {
    /** For `new Dawn({ clock })`, and for whatever else you want to happen in this time. */
    clock,
    pass,
    /** Lets every promise resolve that can, without any time. */
    ticks,
    /** How many timers wait. After an app is ready or ended, that should be none. */
    waiting: () => timers.length,
  };
};
