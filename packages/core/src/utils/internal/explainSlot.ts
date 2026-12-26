import type { Slot } from "src/types/internal/Slot";
import type { Row } from "src/types/Row";
import { toText } from "src/utils/common/toText";
import { isUp } from "src/utils/internal/isUp";

const findReason = ({ state, needs }: Slot<string>) => {
  if (state.status === "failed") {
    return toText(state.problem.error);
  }

  const missing = needs.filter((need) => !isUp(need));

  if (state.status !== "waits" || missing.length === 0) {
    return null;
  }

  return `waits for ${missing.map(({ rule }) => rule.name).join(", ")}`;
};

const measure = (from: number | null, until: number | null) => {
  if (from === null || until === null) {
    return null;
  }

  return Math.round(until - from);
};

export const explainSlot = <Name extends string>(
  slot: Slot<Name>,
  { origin, isBlocking }: { origin: number; isBlocking: boolean },
): Row<Name> => {
  const { rule, state, from, until } = slot;

  return {
    part: rule.name,
    status: state.status,
    needs: [...rule.needs],
    isOptional: rule.isOptional,
    from: measure(origin, from),
    took: measure(from, until),
    isBlocking,
    why: findReason(slot),
  };
};
