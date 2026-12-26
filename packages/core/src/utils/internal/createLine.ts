import { ignore } from "src/utils/common/ignore";
import { afterwards } from "src/utils/internal/afterwards";

/** One after the other, and at once when nobody is in the way. Whatever breaks, the next one still has its turn. */
export const createLine = () => {
  /** Resolves when whoever came last is done. `null` when nobody is there. */
  let last: Promise<void> | null = null;

  return {
    add: <Answer>(work: () => Answer | Promise<Answer>) => {
      const before = last;
      let leave = ignore;

      const mine = new Promise<void>((resolve) => {
        leave = () => {
          if (last === mine) {
            last = null;
          }

          resolve();
        };
      });

      // Before the work begins, because that can bring somebody else.
      last = mine;

      const go = () =>
        afterwards(
          work,
          (answer) => {
            leave();

            return answer;
          },
          (error) => {
            leave();
            // Whoever added it hears of what broke.
            throw error;
          },
        );

      if (before === null) {
        return go();
      }

      return before.then(go);
    },
    /** Resolves when nobody waits any more, also not somebody who came meanwhile. */
    flush: async () => {
      for (let seen = last; seen !== null; seen = last) {
        await seen;
      }
    },
  };
};
