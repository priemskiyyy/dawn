import type { Entries } from "src/types/Entries";
import type { LooseEntry } from "src/types/internal/LooseEntry";
import type { Rule } from "src/types/internal/Rule";
import type { NameOf } from "src/types/NameOf";
import { readDuration } from "src/utils/internal/readDuration";

const createRule = <Name extends string>(
  name: Name,
  {
    part,
    needs = [],
    provide,
    within = "10s",
    optional,
    endsWithin,
  }: LooseEntry<Name>,
): Rule<Name> => {
  // A time that is none has to show now, and not on the day the app ends.
  if (endsWithin !== undefined) {
    readDuration(endsWithin);
  }

  return {
    name,
    part: part ?? {},
    needs: [...needs],
    isOptional: optional !== undefined,
    patience: readDuration(optional ?? within),
    startsWithin: readDuration(within),
    endsWithin,
    provide: (children) => {
      if (provide === undefined) {
        return children;
      }

      return provide(children, part);
    },
  };
};

/** In the order of the list. */
export const createRules = <Parts>(parts: Entries<Parts>) => {
  const rules: Rule<NameOf<Parts>>[] = [];

  for (const name in parts) {
    rules.push(createRule<NameOf<Parts>>(name, parts[name]));
  }

  return rules;
};
