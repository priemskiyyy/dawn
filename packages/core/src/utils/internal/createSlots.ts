import type { Rule } from "src/types/internal/Rule";
import type { Slot } from "src/types/internal/Slot";
import { ignore } from "src/utils/common/ignore";
import { sortRules } from "src/utils/internal/sortRules";

/** One for each rule, once in the order of the list and once with what is needed first. */
export const createSlots = <Name extends string>(rules: Rule<Name>[]) => {
  const sorted: Slot<Name>[] = [];

  for (const rule of sortRules(rules)) {
    sorted.push({
      rule,
      needs: sorted.filter((other) => rule.needs.includes(other.rule.name)),
      state: { status: "waits" },
      from: null,
      until: null,
      freed: Infinity,
      isAwaited: false,
      stopTimer: ignore,
      whenOver: ignore,
      down: undefined,
      isPassed: false,
      ending: undefined,
    });
  }

  const listed = rules.flatMap((rule) =>
    sorted.filter((slot) => slot.rule === rule),
  );

  return { listed, sorted };
};
