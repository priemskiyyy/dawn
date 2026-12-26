import * as fc from "fast-check";
import { choosePatience } from "src/laws/choosePatience.fixture";
import { createDepartures } from "src/laws/createDepartures.fixture";
import type { Departure } from "src/laws/Departure.fixture";
import { patient } from "src/laws/patient.fixture";
import { RUNS } from "src/laws/runs.fixture";
import { startLike } from "src/laws/startLike.fixture";
import type { Way } from "src/laws/Way.fixture";
import { ways } from "src/laws/ways.fixture";
import { createTestClock } from "src/testing/createTestClock";
import type { Clock } from "src/types/Clock";
import type { Duration } from "src/types/Duration";
import { Dawn } from "src/utils/Dawn";
import { describe, expect, test } from "vitest";

type Limit = { endsWithin?: Duration };

const departures = fc.dictionary(
  fc.constantFrom("a", "b", "c", "d", "e", "f"),
  fc.record<Departure>({
    takes: fc.constantFrom(0, 1, 7, 1_000),
    endsWithin: fc.constantFrom(null, 3.5, 20.5),
  }),
);

const createApp = (
  some: Way[],
  ends: { [name: string]: Departure },
  clock: Clock,
) => {
  const told = new Map<string, number>();

  const end = (name: string, takes: number) => {
    told.set(name, clock.now());

    if (takes === 0) {
      return undefined;
    }

    return new Promise<void>((resolve) => {
      clock.after(takes, resolve);
    });
  };

  const limit = (endsWithin: number | null = null): Limit => {
    if (endsWithin === null) {
      return {};
    }

    return { endsWithin: `${endsWithin}ms` };
  };

  const app = new Dawn({
    clock,
    parts: Object.fromEntries(
      some.map((way) => [
        way.name,
        {
          part: {
            start: () => startLike(way, clock),
            dispose: () => end(way.name, ends[way.name]?.takes ?? 0),
          },
          needs: way.needs,
          ...limit(ends[way.name]?.endsWithin),
          ...choosePatience(way),
        },
      ]),
    ),
  });

  return { app, told };
};

describe("any app that ends while whatever is going on", patient, () => {
  test("tells each part to go when the arithmetic says so, and waits for nothing else", async () => {
    await fc.assert(
      fc.asyncProperty(
        ways,
        departures,
        fc.nat({ max: 45 }),
        async (some, ends, moment) => {
          // Never the same moment as something else, because then both answers are right.
          const over = moment + 0.125;
          const { clock, pass, waiting } = createTestClock();
          const { app, told } = createApp(some, ends, clock);
          const expected = createDepartures(some, ends, over);
          const start = app.start();

          await pass(over);

          const end = app
            .dispose("1h")
            .then((problems) => ({ problems, done: clock.now() }));

          await pass(60_000);

          const { problems, done } = await end;

          expect(told).toEqual(expected.told);
          expect(done).toBe(expected.done);

          expect(new Set(problems.map(({ part }) => part))).toEqual(
            new Set(expected.late),
          );

          expect(waiting()).toBe(0);
          await start;
        },
      ),
      { numRuns: RUNS },
    );
  });
});
