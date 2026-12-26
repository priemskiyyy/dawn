import { createTestClock } from "src/testing/createTestClock";
import type { Part } from "src/types/Part";
import type { Problem } from "src/types/Problem";

/** A clock, parts that take their time, and a list of everything that happened. */
export const createLab = () => {
  const time = createTestClock();
  const said: string[] = [];
  const errors: string[] = [];

  /** Is up after so many milliseconds, and down after so many. */
  const takes = (name: string, length: number, end = 0): Part => ({
    start: () => {
      said.push(`${name} starts`);

      return new Promise<void>((up) => {
        time.clock.after(length, () => {
          said.push(`${name} up`);
          up();
        });
      });
    },
    dispose: () => {
      if (end === 0) {
        said.push(`${name} down`);

        return undefined;
      }

      return new Promise<void>((down) => {
        time.clock.after(end, () => {
          said.push(`${name} down`);
          down();
        });
      });
    },
  });

  return {
    ...time,
    said,
    errors,
    takes,
    /** For every app of this lab. */
    base: {
      clock: time.clock,
      onError: ({ part, error, during }: Problem & { during: string }) => {
        errors.push(`${part} ${during}: ${String(error)}`);
      },
    },
  };
};
