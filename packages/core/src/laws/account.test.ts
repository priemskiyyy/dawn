import * as fc from "fast-check";
import { createVisits, type Session } from "src/laws/createVisits.fixture";
import { patient } from "src/laws/patient.fixture";
import { RUNS } from "src/laws/runs.fixture";
import { createTestClock } from "src/testing/createTestClock";
import {
  createSession,
  type SessionState,
} from "src/utils/createSession.fixture";
import { follow } from "src/utils/follow";
import { readUser } from "src/utils/readUser.fixture";
import { describe, expect, test } from "vitest";

const LENGTH = 60;

const length = fc.integer({ min: 0, max: 7 });
const moment = fc.integer({ min: 1, max: LENGTH });

const person = fc.record({
  start: length,
  end: length,
  fails: fc.boolean(),
});

const user = fc.constantFrom("ada", "bob", "eve", null, undefined);

/** Now and then it says several things in the same moment. */
const sessions = fc
  .record({
    first: user,
    then: fc.array(fc.record({ wait: length, user }), { maxLength: 6 }),
    people: fc.record({ ada: person, bob: person, eve: person }),
    left: length,
    nobody: length,
    again: moment,
    over: moment,
  })
  .map(({ first, then, again, over, ...others }): Session => {
    const said = [{ at: 0, user: first }];
    let at = 0;

    for (const next of then) {
      at += next.wait;

      if (at < over && at !== again) {
        said.push({ at, user: next.user });
      }
    }

    return { said, again, over, ...others };
  });

const toState = (who: string | null | undefined): SessionState => {
  if (who === undefined) {
    return { status: "loading" };
  }

  if (who === null) {
    return { status: "out" };
  }

  return { status: "in", user: who };
};

/** The same with the real one: what was told to whom, and when. */
const live = async ({ said, people, left, nobody, again, over }: Session) => {
  const { clock, pass, ticks, waiting } = createTestClock();
  const [first, ...later] = said;
  const source = createSession(toState(first?.user));
  const visits: string[] = [];

  const tell = (what: string, takes = 0) => {
    visits.push(`${clock.now()} ${what}`);

    if (takes === 0) {
      return undefined;
    }

    return new Promise<void>((resolve) => {
      clock.after(takes, resolve);
    });
  };

  const part = follow({
    source,
    id: readUser,
    each: (id) => ({
      start: () => {
        const answer = tell(`${id} starts`, people[id]?.start);

        if (people[id]?.fails !== true) {
          return answer;
        }

        if (answer === undefined) {
          throw new Error("down");
        }

        return answer.then(() => Promise.reject(new Error("down")));
      },
      dispose: () => tell(`${id} ends`, people[id]?.end),
    }),
    left: (id) => tell(`${id} left`, left),
    nobody: () => tell("nobody", nobody),
    onError: () => {},
  });

  const answers: Promise<unknown>[] = [part.start()];

  for (let now = 0; now <= LENGTH; now += 1) {
    for (const { user: next } of later.filter(({ at }) => at === now)) {
      source.set(toState(next));
    }

    if (now === again && again < over) {
      answers.push(part.dispose(), part.start());
    }

    if (now === over) {
      answers.push(part.dispose());
    }

    // Somebody who fails and is tried again several times in one moment needs more promises than one round of them, before the time goes on and after it.
    await ticks();
    await pass(1);
    await ticks();
    await ticks();
  }

  // Whoever is still busy has the time for it.
  await pass(200);
  await Promise.allSettled(answers);

  return { visits, listeners: source.listeners.size, waiting: waiting() };
};

describe("whoever comes and goes", patient, () => {
  test("is told what the arithmetic says, and at that millisecond", async () => {
    await fc.assert(
      fc.asyncProperty(sessions, async (session) => {
        expect(await live(session)).toEqual({
          visits: createVisits(session),
          listeners: 0,
          waiting: 0,
        });
      }),
      { numRuns: RUNS },
    );
  });
});
