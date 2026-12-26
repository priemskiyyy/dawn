import type { Answer } from "src/types/Answer";
import type { Duration } from "src/types/Duration";
import type { Nest } from "src/types/internal/Nest";
import type { Problem } from "src/types/Problem";
import { assertUnreachable } from "src/utils/common/assertUnreachable";
import type { Dawn } from "src/utils/Dawn";
import { afterwards } from "src/utils/internal/afterwards";

type Inside = Pick<Dawn, "start" | "now" | "subscribe"> & {
  end: (within?: Duration) => Problem[] | Promise<Problem[]>;
  abandon: Nest["abandon"];
};

/** What a Dawn says to the one around it. */
export const createNest = ({
  start,
  now,
  subscribe,
  end,
  abandon,
}: Inside): Nest => {
  /** What was too late in there can still come up. */
  const waitUntilReady = (comeUp: () => void) => {
    const look = () => {
      if (now().status === "ready") {
        stop();
        comeUp();
      }
    };

    const stop = subscribe(look);

    // It may have come up right after its answer.
    look();
  };

  const read = (answer: Answer, comeUp: () => void) => {
    if (answer.status === "ready") {
      return;
    }

    if (answer.status === "failed") {
      waitUntilReady(comeUp);
      throw answer.problems[0]?.error;
    }

    if (answer.status === "ended") {
      throw new Error("Dawn: it ended already, and does not start again.");
    }

    assertUnreachable(answer);
  };

  return {
    start: (comeUp) => {
      const answer = start();

      if (now().status === "ready") {
        return undefined;
      }

      return answer.then((one) => {
        read(one, comeUp);
      });
    },
    end: (within) =>
      afterwards(
        () => end(within),
        (problems) => problems.map(({ error }) => error),
      ),
    abandon,
    listWaiting: () => {
      const status = now();

      if (status.status !== "starting") {
        return [];
      }

      return status.waiting;
    },
  };
};
