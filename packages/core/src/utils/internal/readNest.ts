import type { Nest } from "src/types/internal/Nest";
import type { Part } from "src/types/Part";
import { MARK } from "src/utils/constants/mark";

const isNest = (part: Part): part is Part & { [MARK]: Nest } => MARK in part;

/** `null` for a part without parts of its own, which is nearly every one. */
export const readNest = (part: Part) => {
  if (!isNest(part)) {
    return null;
  }

  return part[MARK];
};
