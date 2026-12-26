---
title: Testing
description: "Break your app on purpose, stand-ins, a clock that you move, and where the time went."
---

# Testing

Everything here is in `@priemskiyyy/dawn/testing`, and no line of it gets into your app.

## Break it on purpose

`attack` starts your app again and again, each time with one thing wrong, and says in sentences what broke:

```ts
// src/app.test.ts
import { attack } from "@priemskiyyy/dawn/testing";
import { createApp } from "src/createApp";
import { expect, test } from "vitest";

test("nothing breaks when one of them is slow, fails or ends late", async () => {
  expect(await attack(createApp)).toEqual([]);
});
```

It tries four things with each part: its start is slow, its first start fails, it ends late, and the app ends while it starts.

| It says                                                                    | Do                                                                                |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `"session" breaks when "disk" is slow. Does it need "disk"?`               | Write `needs: ["disk"]`                                                           |
| `"session" does not end when "disk" is gone already. Does it need "disk"?` | The same. It needs the disk for the end, too                                      |
| `"feed" cannot be started a second time, so a retry does not help: …`      | Its `start` has to work again after a failure                                     |
| `"jobs" does not end when the app ends while "db" starts: …`               | Its `dispose` believes that everything was there                                  |
| `"jobs" does not end: … did not end within 2000ms.`                        | Nothing was wrong yet. Its `dispose` waits for something that never comes         |
| `"feed" does not start, and nothing was wrong yet: …`                      | The app does not start in a test at all. Mostly a mock is missing, or its `needs` |

**It looks at the parts of the app that you give it.** A [Dawn inside](./parts.md#a-dawn-inside-of-a-dawn) or [an account](./accounts.md#test-it) is one part for it, so attack those alone, too. And it changes when things happen, not what they answer.

**It hears what a `start` or a `dispose` throws or rejects.** A worker that catches its own errors and writes them into a log breaks without a word, here and in the real app. In a test, let its `dispose` reject when one of its jobs failed.

**It has to get a new app each time,** so give it a function that makes everything anew: the app, its parts, and the mocks in them. One that gives back the same app was started and ended already.

| Option     | Says                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------ |
| `slow`     | How many milliseconds late a slow part is. `30`, and longer than your parts take in a test |
| `patience` | After how many milliseconds something hangs. `2000`                                        |

## Several things at once

`stress` does the same with two things wrong, and after every pair with more by chance. What it finds is made as small as it gets:

```ts
import { stress } from "@priemskiyyy/dawn/testing";
import { createApp } from "src/createApp";

const problems = await stress(createApp, { runs: 500, seed: 7 });

console.log(problems); // [] is good
```

**`runs` is how often it starts your app, and `100` if you say nothing.** Every pair takes 78 starts for four parts, 300 for eight, and 666 for twelve. A run at night can have all of them. Each start that is slow takes real time, so 100 of them are some seconds: give such a test a longer timeout.

The same `seed` does the same again, and each sentence ends with its own. So a test may take another one each time, such as `seed: Date.now()`, and what it found can be repeated.

## From the command line

`@priemskiyyy/dawn-cli` does both without a test, and draws two pictures:

```sh
pnpm add -D @priemskiyyy/dawn-cli
```

```text
$ dawn attack src/createApp.ts
3 parts, with one thing wrong at a time.

1 problem:

  "session" breaks when "disk" is slow. Does it need "disk"?
```

| Command       | Does                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------- |
| `dawn attack` | The same as `attack`                                                                      |
| `dawn stress` | The same as `stress`, with `--runs` and `--seed`                                          |
| `dawn time`   | Starts the app once, draws [where the time went](#where-the-time-went), and ends it again |
| `dawn graph`  | Draws who waits for whom, for Mermaid. It starts nothing                                  |

The file exports what makes a new app, as `createApp` or as its default. `--json` is for a program. It goes with 0 when it found nothing, with 1 when it did, and with 2 when it could not do it.

- **It starts the parts that are in the file.** Give it one with mocks for whatever costs money or writes somewhere.
- **It reads what Node reads**, TypeScript included, but no JSX. For an app whose `provide` is written in JSX, install [`tsx`](https://tsx.is) and write `NODE_OPTIONS="--import tsx" dawn attack src/app.tsx`, or call `attack` in a test.
- **`--json` is alone in the output**, whatever your app logs. Only a program that your app starts, and that writes into the same terminal, still gets in between.

## Stand-ins

`with` gives you the same app with other parts, also in the providers. The order and the rules stay:

```ts
// src/offers.test.ts
import { createMockPart } from "@priemskiyyy/dawn/testing";
import { createApp } from "src/createApp";
import { expect, test } from "vitest";

test("the app opens without offers", async () => {
  const offers = createMockPart();
  const app = createApp().with({ offers });
  const start = app.start();

  offers.fail(new Error("offline"));

  expect(await start).toEqual({ status: "ready", without: ["offers"] });
  expect(offers.starts).toBe(1);
});
```

A mock part does what the test says: `up()`, `fail(error)`, or nothing at all, which is a request that hangs.

**`with` changes what the app starts and what its providers get, and nothing else.** A part that got the real disk when it was made still has that one. Let `createApp` take such a thing as an argument then.

A stand-in needs everything that is public in the real one, or it does not compile. `createMockPart({ has: () => true })` has a `has` too. Most libraries bring a better one along, such as `createMockAdapter`.

## Time

With a clock that you move, a test for ten seconds takes none:

```ts
// src/patience.test.ts
import { Dawn } from "@priemskiyyy/dawn";
import { createMockPart, createTestClock } from "@priemskiyyy/dawn/testing";
import { expect, test } from "vitest";

test("nobody looks at a splash for ever", async () => {
  const { clock, pass } = createTestClock();

  const app = new Dawn({
    parts: { disk: { part: createMockPart(), within: "5s" } },
    clock,
  });

  app.start();
  await pass(4_999);
  expect(app.now()).toEqual({ status: "starting", waiting: ["disk"] });

  await pass(1);
  expect(app.now().status).toBe("failed");
});
```

## Where the time went

```ts
import { waterfall } from "@priemskiyyy/dawn/testing";
import { createApp } from "src/createApp";

const app = createApp();

await app.start();
console.log(waterfall(app));
```

```text
disk    ██ 20 ms
session   ████████████████ 160 ms
words     ░░░░ 40 ms
offers                    ██ 20 ms
```

**Only what is `█` was waited for.** Make those quicker, and nothing else: with words that take no time, this app is ready at the very same moment. `app.explain()` has the same as data.

<details>
<summary>The files that stand for your own app</summary>

```ts
// src/createApp.ts
import { Dawn } from "@priemskiyyy/dawn";
import { createDisk } from "src/createDisk";

export const createApp = () => {
  const disk = createDisk();

  return new Dawn({
    parts: {
      disk: { part: disk },
      session: { part: { start: () => disk.read("user") }, needs: ["disk"] },
      offers: { part: { start: async () => {} }, optional: "500ms" },
    },
  });
};
```

```ts
// src/createDisk.ts
export const createDisk = () => {
  const values = new Map<string, string>();

  return {
    start: async () => {
      values.set("user", "ada");
    },
    read: (key: string) => {
      if (values.size === 0) {
        throw new Error("the disk is not open");
      }

      return values.get(key) ?? null;
    },
  };
};
```

</details>
