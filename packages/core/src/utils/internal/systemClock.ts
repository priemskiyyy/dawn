import type { Clock } from "src/types/Clock";

export const systemClock: Clock = {
  now: () => performance.now(),
  after: (length, run) => {
    const timer = setTimeout(run, length);

    return () => {
      clearTimeout(timer);
    };
  },
};
