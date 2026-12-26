import { createTrialRunner } from "src/testing/internal/createTrialRunner";
import { findMissedAtTheEnd } from "src/testing/internal/findMissedAtTheEnd";
import { leaveAlone } from "src/testing/internal/leaveAlone";
import type { AttackOptions } from "src/types/AttackOptions";
import type { TrialRunner } from "src/types/internal/TrialRunner";
import { toText } from "src/utils/common/toText";
import type { Dawn } from "src/utils/Dawn";

type Target = { name: string; isOptional: boolean };

type Attempt = {
  run: TrialRunner;
  names: string[];
  /** Whoever is known not to end when somebody else is gone or late. */
  unending: Set<string>;
};

const makeSlow = async ({ name }: Target, { run }: Attempt) => {
  const { broken } = await run({
    faults: [{ part: name, kind: "is slow" }],
    isCutShort: false,
  });

  return broken.map(({ part, why }) => {
    if (part === name) {
      return `"${name}" breaks when it is slow itself: ${why}`;
    }

    return `"${part}" breaks when "${name}" is slow. Does it need "${name}"?`;
  });
};

const failFirst = async ({ name, isOptional }: Target, { run }: Attempt) => {
  const { first, broken } = await run({
    faults: [{ part: name, kind: "fails first" }],
    isCutShort: false,
  });

  const found = broken.map(({ part, why }) => {
    if (part === name) {
      return `"${name}" cannot be started a second time, so a retry does not help: ${why}`;
    }

    return `"${part}" breaks when "${name}" fails first.`;
  });

  if (isOptional && first.status !== "ready") {
    found.unshift(
      `"${name}" is optional, and the app is "${first.status}" without it.`,
    );
  }

  return found;
};

const endLate = async ({ name }: Target, { run, names, unending }: Attempt) => {
  const { problems } = await run({
    faults: [{ part: name, kind: "ends late" }],
    isCutShort: false,
  });

  const found: string[] = [];

  for (const { part, error } of problems) {
    const missed = await findMissedAtTheEnd(part, { names, run });

    unending.add(part);

    if (missed.length === 0) {
      found.push(
        `"${part}" does not end when "${name}" ends late: ${toText(error)}`,
      );
    }

    for (const need of missed) {
      found.push(
        `"${part}" does not end when "${need}" is gone already. Does it need "${need}"?`,
      );
    }
  }

  return found;
};

const endMeanwhile = async ({ name }: Target, { run, unending }: Attempt) => {
  const { problems } = await run({
    faults: [{ part: name, kind: "is slow" }],
    isCutShort: true,
  });

  return problems.flatMap(({ part, error }) => {
    // It misses somebody at the end, and an early end is one too.
    if (unending.has(part)) {
      return [];
    }

    return [
      `"${part}" does not end when the app ends while "${name}" starts: ${toText(error)}`,
    ];
  });
};

/**
 * Starts your app again and again, each time with one thing wrong, and says in words what broke: a need that nobody wrote down, a part that a retry does not help, one that does not end. Empty is good.
 *
 * `create` has to make a new app with new parts each time, with mocks for whatever costs money.
 *
 * @example
 * ```ts
 * expect(await attack(createApp)).toEqual([]);
 * ```
 */
export const attack = async (
  create: () => Dawn,
  options: AttackOptions = {},
): Promise<string[]> => {
  const run = createTrialRunner(create, options);
  const already = await leaveAlone(run);

  if (already.length > 0) {
    return already;
  }

  const targets = create()
    .explain()
    .map(({ part, isOptional }) => ({ name: part, isOptional }));

  const attempt = {
    run,
    names: targets.map(({ name }) => name),
    unending: new Set<string>(),
  };

  const found = new Set<string>();

  const checks = [makeSlow, failFirst, endLate, endMeanwhile].flatMap((check) =>
    targets.map((target) => () => check(target, attempt)),
  );

  for (const check of checks) {
    for (const sentence of await check()) {
      found.add(sentence);
    }
  }

  return [...found];
};
