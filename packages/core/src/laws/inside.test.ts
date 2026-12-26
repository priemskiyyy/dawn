import * as fc from "fast-check";
import { createWitness, type Nature } from "src/laws/createWitness.fixture";
import { live } from "src/laws/live.fixture";
import { natures } from "src/laws/natures.fixture";
import { patient } from "src/laws/patient.fixture";
import { RUNS } from "src/laws/runs.fixture";
import type { Way } from "src/laws/Way.fixture";
import { ways } from "src/laws/ways.fixture";
import { createTestClock } from "src/testing/createTestClock";
import type { Clock } from "src/types/Clock";
import { Dawn } from "src/utils/Dawn";
import { follow } from "src/utils/follow";
import { describe, expect, test } from "vitest";

type Life = {
  some: Way[];
  kinds: { [name: string]: Nature };
  length: number;
};

const alone = (app: Dawn) => app;

const inAnotherDawn = (inner: Dawn, clock: Clock) =>
  new Dawn({ clock, parts: { inner: { part: inner, within: "1h" } } });

const inAnAccount = (inner: Dawn, clock: Clock) => {
  const account = follow({
    source: { get: () => "ada", subscribe: () => () => {} },
    id: (user) => user,
    each: () => inner,
    // The app is told as well, and that is compared.
    onError: () => {},
  });

  return new Dawn({
    clock,
    parts: { account: { part: account, within: "1h" } },
  });
};

/** The whole life of an app: what each part was told and when, and who did not end. */
const tell = async (
  { some, kinds, length }: Life,
  place: (app: Dawn, clock: Clock) => Dawn,
) => {
  const { clock, pass, waiting } = createTestClock();
  const witness = createWitness(some, kinds, clock);
  const app = place(witness.app, clock);
  const answers = await live(app, { pass, length });
  const end = app.dispose("30ms");

  await pass(60);

  const problems = await end;

  // Alone, whoever only waited is late too. From the outside, only who held them up has a name.
  const late = problems.flatMap(({ error }) => {
    const sentence = String(error);

    if (/"[a-f]" did .* waiting for/u.test(sentence)) {
      return [];
    }

    return sentence.match(/"[a-f]"/gu) ?? [];
  });

  await Promise.all(answers);

  return {
    said: witness.said,
    late,
    waiting: waiting(),
  };
};

const lives = fc.record<Life>({
  some: ways,
  kinds: natures,
  length: fc.integer({ min: 0, max: 40 }),
});

describe("any app does at every moment what it does alone", patient, () => {
  test("inside of another Dawn, also when it fails and hangs", async () => {
    await fc.assert(
      fc.asyncProperty(lives, async (life) => {
        expect(await tell(life, inAnotherDawn)).toEqual(
          await tell(life, alone),
        );
      }),
      { numRuns: RUNS },
    );
  });

  test("inside of an account, which starts from the beginning after a failure", async () => {
    await fc.assert(
      fc.asyncProperty(lives, async ({ some, kinds, length }) => {
        const good: Life["kinds"] = {};

        for (const [name, { isEnding }] of Object.entries(kinds)) {
          good[name] = { isEnding, failures: 0 };
        }

        const life = { some, kinds: good, length };

        expect(await tell(life, inAnAccount)).toEqual(await tell(life, alone));
      }),
      { numRuns: RUNS },
    );
  });
});
