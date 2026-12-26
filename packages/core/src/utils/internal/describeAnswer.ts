import type { Answer } from "src/types/Answer";
import type { Row } from "src/types/Row";
import { assertUnreachable } from "src/utils/common/assertUnreachable";
import { toText } from "src/utils/common/toText";

type Start = { rows: Row[]; length: number };

/** The lines that a log gets when a server has started, or has not. */
export const describeAnswer = (now: Answer, { rows, length }: Start) => {
  if (now.status === "failed") {
    return now.problems.map(
      ({ part, error }) => `${part} did not start: ${toText(error)}`,
    );
  }

  if (now.status === "ready") {
    const without = now.without.map((part) => `, without ${part}`).join("");

    // What is still on its way may come, and says nothing yet.
    const reasons = rows.flatMap(({ part, status, why }) => {
      if (status !== "failed") {
        return [];
      }

      return [`${part} did not start: ${why}`];
    });

    return [`ready in ${Math.round(length)} ms${without}`, ...reasons];
  }

  // Somebody else ended it, and will know why.
  if (now.status === "ended") {
    return [];
  }

  return assertUnreachable(now);
};
