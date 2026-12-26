import { ignore } from "src/utils/common/ignore";
import { Dawn } from "src/utils/Dawn";
import { hang } from "src/utils/hang.fixture";
import { createNest } from "src/utils/internal/createNest";
import { expect, test } from "vitest";

const nestOne = (app: Dawn) =>
  createNest({
    start: app.start,
    now: app.now,
    subscribe: app.subscribe,
    end: app.dispose,
    abandon: () => [],
  });

test("an answer that nobody knows is a failure, and no silence", async () => {
  const app = new Dawn({ parts: {} });

  Object.defineProperty(app, "start", {
    value: async () => ({ status: "asleep" }),
  });

  await expect(nestOne(app).start(ignore)).rejects.toThrow(
    new Error('Dawn: nobody expected {"status":"asleep"}.'),
  );
});

test("names whom it waits for, and nobody before the start and after the end", async () => {
  const app = new Dawn({
    parts: { silo: { part: { start: hang } }, words: { part: {} } },
  });

  const { listWaiting } = nestOne(app);

  expect(listWaiting()).toEqual([]);

  const start = app.start();

  expect(listWaiting()).toEqual(["silo"]);
  await app.dispose("0ms");
  await start;
  expect(listWaiting()).toEqual([]);
});
