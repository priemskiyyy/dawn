import * as fc from "fast-check";
import { createWitness } from "src/laws/createWitness.fixture";
import { live } from "src/laws/live.fixture";
import { natures } from "src/laws/natures.fixture";
import { patient } from "src/laws/patient.fixture";
import { RUNS } from "src/laws/runs.fixture";
import { ways } from "src/laws/ways.fixture";
import { createTestClock } from "src/testing/createTestClock";
import { describe, expect, test } from "vitest";

describe("any app that is tried again until it is ready", patient, () => {
  test("is ready with everything, and started each part only as often as it failed", async () => {
    await fc.assert(
      fc.asyncProperty(ways, natures, async (some, kinds) => {
        const { clock, pass, waiting } = createTestClock();
        const witness = createWitness(some, kinds, clock);

        const answers = await live(witness.app, { pass, length: 420 });

        await Promise.all(answers);
        expect(witness.app.now()).toEqual({ status: "ready", without: [] });
        expect(witness.wrong).toEqual([]);
        expect(waiting()).toBe(0);

        for (const { name } of some) {
          expect([name, witness.starts.get(name)]).toEqual([
            name,
            (kinds[name]?.failures ?? 0) + 1,
          ]);
        }
      }),
      { numRuns: Math.ceil(RUNS / 5) },
    );
  });
});

describe("any app that ends at any moment", patient, () => {
  test("forgets nobody, ends nobody before who needs it, and says who did not end", async () => {
    await fc.assert(
      fc.asyncProperty(
        ways,
        natures,
        fc.nat({ max: 40 }),
        async (some, kinds, length) => {
          const { clock, pass, waiting } = createTestClock();
          const witness = createWitness(some, kinds, clock);
          const { app, wrong, up, downs } = witness;
          const answers = await live(witness.app, { pass, length });
          const end = app.dispose("30ms");

          // Nobody takes longer than 12, so whoever ends at all is down by now.
          await pass(29);

          const stuck = downs.filter((name) => kinds[name]?.isEnding === false);

          if (stuck.length === 0) {
            expect([...up]).toEqual([]);
          }

          await pass(31);

          const problems = await end;
          const reported = problems.map(({ part }) => part);

          expect([...up]).toEqual([]);
          expect(wrong).toEqual([]);
          expect(waiting()).toBe(0);
          expect(reported).toEqual(expect.arrayContaining(stuck));
          // Everybody who asked it to start got an answer.
          await Promise.all(answers);

          if (stuck.length === 0) {
            expect(reported).toEqual([]);
          }

          const ended = some.filter(({ name }) => downs.includes(name));

          for (const { name, needs } of ended) {
            const later = needs.map((need) => downs.indexOf(need));

            expect(downs.indexOf(name)).toBeLessThan(
              Math.min(Infinity, ...later),
            );
          }
        },
      ),
      { numRuns: RUNS },
    );
  });
});
