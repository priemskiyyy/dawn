import * as fc from "fast-check";
import { createArithmetic } from "src/laws/createArithmetic.fixture";
import { createRandomApp } from "src/laws/createRandomApp.fixture";
import { patient } from "src/laws/patient.fixture";
import { RUNS } from "src/laws/runs.fixture";
import { summarize } from "src/laws/summarize.fixture";
import { ways } from "src/laws/ways.fixture";
import { createTestClock } from "src/testing/createTestClock";
import { describe, expect, test } from "vitest";

const LENGTH = 45;

describe("any app", patient, () => {
  test("is at every millisecond what the arithmetic says", async () => {
    await fc.assert(
      fc.asyncProperty(ways, async (some) => {
        const { clock, pass } = createTestClock();
        const app = createRandomApp(some, clock);
        const { summarize: expected } = createArithmetic(some);
        const start = app.start();

        for (let now = 0; now <= LENGTH; now += 1) {
          await pass(now === 0 ? 0 : 1);
          expect({ now, ...summarize(app.now()) }).toEqual({
            now,
            ...expected(now),
          });
        }

        const end = app.dispose("0ms");

        await pass(0);
        await end;
        await start;
      }),
      { numRuns: RUNS },
    );
  });
});
