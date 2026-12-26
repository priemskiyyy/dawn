import type { Slot } from "src/types/internal/Slot";
import type { Status } from "src/types/Status";
import { isUp } from "src/utils/internal/isUp";

/** What an app that was started is now. It is read off its parts each time, and kept nowhere beside them. */
export const readStatus = <Name extends string>(
  slots: Slot<Name>[],
): Status<Name> => {
  const problems = slots.flatMap(({ rule, state }) => {
    if (rule.isOptional || state.status !== "failed") {
      return [];
    }

    return [state.problem];
  });

  if (problems.length > 0) {
    return { status: "failed", problems };
  }

  const missing = slots.filter((slot) => !isUp(slot));

  const waiting = missing.flatMap(({ rule, freed }) => {
    if (freed < Infinity) {
      return [];
    }

    return [rule.name];
  });

  if (waiting.length > 0) {
    return { status: "starting", waiting };
  }

  return { status: "ready", without: missing.map(({ rule }) => rule.name) };
};
