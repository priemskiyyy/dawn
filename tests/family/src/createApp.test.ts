import { attack, stress } from "@priemskiyyy/dawn/testing";
import { createApp } from "src/createApp";
import { createBrokenApp } from "src/createBrokenApp";
import { orThrow } from "src/orThrow";
import { expect, test } from "vitest";

test("every library of the family is a part, and the app is ready with all of them", async () => {
  const app = createApp();

  await app.start();
  await expect
    .poll(() => app.explain().map(({ status }) => status))
    .toEqual(app.explain().map(() => "up"));
  expect(app.now()).toEqual({ status: "ready", without: [] });
  expect(await app.dispose()).toEqual([]);
});

test("each of them may be slow, fail first and end late, and nothing breaks", async () => {
  expect(await attack(createApp, { slow: 10 })).toEqual([]);
}, 60_000);

test("also when several of them are", async () => {
  expect(await stress(createApp, { runs: 150, slow: 10 })).toEqual([]);
}, 60_000);

// Once the first answer is another one, docs/libraries.md can say less.
test("Chime and Gloss only answer that they failed, so Dawn hears it through one line", async () => {
  expect(await createBrokenApp(() => {}).start()).toEqual({
    status: "ready",
    without: [],
  });
  expect(await createBrokenApp(orThrow).start()).toEqual({
    status: "ready",
    without: ["chime", "gloss"],
  });
});
