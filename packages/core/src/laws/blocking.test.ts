import * as fc from "fast-check";
import { createArithmetic } from "src/laws/createArithmetic.fixture";
import { createRandomApp } from "src/laws/createRandomApp.fixture";
import { patient } from "src/laws/patient.fixture";
import { RUNS } from "src/laws/runs.fixture";
import type { Way } from "src/laws/Way.fixture";
import { ways } from "src/laws/ways.fixture";
import { createTestClock } from "src/testing/createTestClock";
import { namesBlocking } from "src/utils/namesBlocking.fixture";
import { describe, expect, test } from "vitest";

/** Starts it, and gives back who was in the way. */
const listBlocking = async (some: Way[]) => {
  const { clock, pass } = createTestClock();
  const app = createRandomApp(some, clock);
  const start = app.start();

  await pass(100);
  await start;

  const names = namesBlocking(app);

  const end = app.dispose("0ms");

  await pass(0);
  await end;

  return names;
};

describe("whoever is not blocking", patient, () => {
  test("can be as quick as it wants, and the app is not ready sooner", async () => {
    await fc.assert(
      fc.asyncProperty(ways, async (some) => {
        const { ready, givenUp } = createArithmetic(some);
        const blocking = await listBlocking(some);

        if (ready === Infinity) {
          expect(blocking).toEqual([]);

          return;
        }

        // Whoever was given up is no question of time: when it comes, others start that were given up with it.
        const slow = [...blocking, ...givenUp];

        const quicker = some.map((way): Way => {
          if (slow.includes(way.name)) {
            return way;
          }

          return { ...way, does: { what: "comes up", after: 0 } };
        });

        expect(createArithmetic(quicker).ready).toBe(ready);
        expect(blocking.length > 0 || ready === 0).toBe(true);
      }),
      { numRuns: RUNS },
    );
  });
});
