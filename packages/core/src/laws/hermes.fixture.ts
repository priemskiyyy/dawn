import { createArithmetic } from "src/laws/createArithmetic.fixture";
import { createRandomApp } from "src/laws/createRandomApp.fixture";
import { summarize } from "src/laws/summarize.fixture";
import type { Summary } from "src/laws/Summary.fixture";
import type { Way } from "src/laws/Way.fixture";
import { createTestClock } from "src/testing/createTestClock";
import { stress } from "src/testing/stress";
import { waterfall } from "src/testing/waterfall";
import { createSession } from "src/utils/createSession.fixture";
import { Dawn } from "src/utils/Dawn";
import { follow } from "src/utils/follow";
import { readUser } from "src/utils/readUser.fixture";

// A program of its own, for scripts/verify-hermes.mjs. It has no test runner in it, because the engine of a phone runs it, and Node does too.

declare global {
  /** Random apps. The script makes them, as the laws do. */
  var DAWN_WAYS: Way[][];
  /** Where the answer goes, because each engine writes in a way of its own. */
  var DAWN_SAY: (line: string) => void;
}

const LENGTH = 45;

const live = async (some: Way[]) => {
  const { clock, pass } = createTestClock();
  const app = createRandomApp(some, clock);
  const { summarize: expected } = createArithmetic(some);
  const start = app.start();
  const said: Summary[] = [];
  const wrong: number[] = [];

  for (let now = 0; now <= LENGTH; now += 1) {
    await pass(now === 0 ? 0 : 1);

    const summary = summarize(app.now());

    said.push(summary);

    if (JSON.stringify(summary) !== JSON.stringify(expected(now))) {
      wrong.push(now);
    }
  }

  const picture = waterfall(app);
  const end = app.dispose("0ms");

  await pass(0);
  await end;
  await start;

  return { said, wrong, picture };
};

const tellAStory = async () => {
  const said: string[] = [];
  const source = createSession({ status: "in", user: "ada" });

  const account = follow({
    source,
    id: readUser,
    each: (user) => ({
      start: () => said.push(`${user} in`),
      dispose: () => said.push(`${user} out`),
    }),
    left: (user) => said.push(`${user} left`),
  });

  const app = new Dawn({
    parts: {
      session: { part: { start: () => Promise.resolve() } },
      account: { part: account, needs: ["session"], within: "1.5s" },
      gone: {
        part: { start: () => Promise.reject(new TypeError("gone")) },
        optional: "0s",
      },
    },
    onError: ({ part, error }) => said.push(`${part}: ${String(error)}`),
  });

  await app.start();
  source.set({ status: "in", user: "bob" });
  await account.flush();
  said.push(JSON.stringify(app.now()), JSON.stringify(await app.dispose("2s")));

  return said;
};

const readMessage = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return String(error);
  }

  return "nothing";
};

/** Everything that the engine says, as one line of JSON. */
const answer = async () => {
  const apps: Awaited<ReturnType<typeof live>>[] = [];

  for (const some of globalThis.DAWN_WAYS) {
    apps.push(await live(some));
  }

  return {
    apps,
    story: await tellAStory(),
    stress: await stress(
      () =>
        new Dawn({
          parts: {
            a: { part: {} },
            b: { part: { start: () => {} }, needs: ["a"] },
          },
        }),
      { runs: 10, slow: 2, patience: 40 },
    ),
    circle: readMessage(
      () =>
        new Dawn({
          parts: {
            a: { part: {}, needs: ["b"] },
            b: { part: {}, needs: ["a"] },
          },
        }),
    ),
    time: readMessage(
      () => new Dawn({ parts: { a: { part: {}, within: "-1s" } } }),
    ),
  };
};

answer().then(
  (all) => {
    globalThis.DAWN_SAY(JSON.stringify(all));
  },
  (error: unknown) => {
    globalThis.DAWN_SAY(JSON.stringify({ error: String(error) }));
  },
);
