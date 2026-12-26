import type { Duration } from "src/types/Duration";
import { ignore } from "src/utils/common/ignore";
import { isPromiseLike } from "src/utils/common/isPromiseLike";
import { readDuration } from "src/utils/internal/readDuration";
import { systemClock } from "src/utils/internal/systemClock";

/** For what is waited for one after the other: each has its time, and all of it is over once nobody around waits any more. */
export const createPatience = () => {
  let isOver = false;
  let refuse = ignore;

  return {
    isOver: () => isOver,
    begin: () => {
      isOver = false;
    },
    end: () => {
      isOver = true;
      refuse();
    },
    /** The same answer, or a rejection when it takes too long. What took no time starts no timer. Without a time, somebody else looks at the clock. */
    wait: <Answer>(
      answer: Answer | Promise<Answer>,
      what: string,
      within?: Duration,
    ) => {
      if (!isPromiseLike(answer)) {
        return answer;
      }

      let stopTimer = ignore;

      const late = new Promise<never>((_, reject) => {
        refuse = () => {
          reject(new Error(`Dawn: ${what} within ${within}.`));
        };

        if (isOver) {
          refuse();
        } else if (within !== undefined) {
          stopTimer = systemClock.after(readDuration(within), refuse);
        }
      });

      return Promise.race([answer, late]).finally(stopTimer);
    },
  };
};
