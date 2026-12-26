import type { Part } from "src/types/Part";
import { readNest } from "src/utils/internal/readNest";

/** Throws or rejects when it does not start. */
export const startPart = (part: Part, comeUp: () => void): unknown => {
  const nest = readNest(part);

  if (nest === null) {
    return part.start?.();
  }

  return nest.start(comeUp);
};
