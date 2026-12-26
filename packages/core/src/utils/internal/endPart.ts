import type { Duration } from "src/types/Duration";
import type { Part } from "src/types/Part";
import { afterwards } from "src/utils/internal/afterwards";
import { readNest } from "src/utils/internal/readNest";

/** Answers what did not end well, and never rejects. What has parts of its own looks at the time itself, and names who is late. */
export const endPart = (part: Part, within?: Duration) => {
  const nest = readNest(part);

  if (nest !== null) {
    return nest.end(within);
  }

  return afterwards<unknown, unknown[]>(
    () => part.dispose?.(),
    () => [],
    (error) => [error],
  );
};
