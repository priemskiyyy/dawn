import type { Rule } from "src/types/internal/Rule";

/** In your order, and what somebody needs comes before them. Throws for what can never start. */
export const sortRules = <Name extends string>(rules: Rule<Name>[]) => {
  const sorted = new Set<Rule<Name>>();

  const visit = (rule: Rule<Name>, path: string[]) => {
    const { name, needs, isOptional } = rule;

    if (sorted.has(rule)) {
      return;
    }

    if (path.includes(name)) {
      const circle = [...path.slice(path.indexOf(name)), name];

      throw new Error(`Dawn: "${circle.join('" needs "')}". That is a circle.`);
    }

    for (const need of needs) {
      const needed = rules.find((other) => other.name === need);

      if (needed === undefined) {
        throw new Error(
          `Dawn: "${name}" needs "${need}", and there is no such part.`,
        );
      }

      if (needed.isOptional && !isOptional) {
        throw new Error(
          `Dawn: "${name}" needs "${need}", and "${need}" is optional. Make both optional, or none.`,
        );
      }

      visit(needed, [...path, name]);
    }

    sorted.add(rule);
  };

  for (const rule of rules) {
    visit(rule, []);
  }

  return [...sorted];
};
