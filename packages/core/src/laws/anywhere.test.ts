import * as fc from "fast-check";
import {
  type Act,
  createHousehold,
  type Household,
  type Place,
} from "src/laws/createHousehold.fixture";
import { patient } from "src/laws/patient.fixture";
import { RUNS } from "src/laws/runs.fixture";
import type { SessionState } from "src/utils/createSession.fixture";
import { describe, expect, test } from "vitest";

type Story = Household & { acts: { act: Act; wait: number }[] };

/** Mostly none, because what is over at once is where nobody waits for anybody. */
const length = fc.oneof(
  { weight: 3, arbitrary: fc.constant(0) },
  { weight: 1, arbitrary: fc.integer({ min: 1, max: 12 }) },
);

const state = fc.constantFrom<SessionState>(
  { status: "in", user: "ada" },
  { status: "in", user: "bob" },
  { status: "out" },
  { status: "loading" },
);

const act = fc.oneof(
  { weight: 5, arbitrary: state },
  { weight: 1, arbitrary: fc.constantFrom<Act>("start", "dispose") },
);

const person = fc.record({ start: length, end: length });

const surprise = fc.record({
  place: fc.constantFrom<Place>("each", "start", "dispose", "left", "nobody"),
  after: fc.integer({ min: 0, max: 2 }),
  act,
});

const stories = fc.record<Story>({
  first: state,
  people: fc.record({ ada: person, bob: person }),
  hasParts: fc.boolean(),
  left: length,
  nobody: length,
  surprises: fc.array(surprise, { maxLength: 2 }),
  acts: fc.array(fc.record({ act, wait: length }), { maxLength: 9 }),
});

describe("an account", patient, () => {
  test("is who the session says, one after the other and nobody twice, from wherever somebody changes it", async () => {
    await fc.assert(
      fc.asyncProperty(stories, async ({ acts, ...household }) => {
        const { act: does, turns, settle, end } = createHousehold(household);

        does("start");

        for (const { act: next, wait } of acts) {
          does(next);
          await turns(wait);
        }

        const { is, should } = await settle();

        expect(is).toEqual(should);
        expect(await end()).toEqual({ wrong: [], there: [], listeners: 0 });
      }),
      { numRuns: RUNS },
    );
  });
});
