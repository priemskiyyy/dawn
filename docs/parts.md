---
title: The list
description: "Every word of the list, what counts as a part, and what happens when something fails, hangs or comes late."
---

# The list

```ts
import { Dawn } from "@priemskiyyy/dawn";
import { analytics, disk, flags, session } from "src/libraries";

export const app = new Dawn({
  parts: {
    analytics: { part: analytics },
    disk: { part: { start: disk.ready, dispose: disk.dispose } },
    session: { part: session, needs: ["disk"], within: "5s" },
    flags: { part: flags, needs: ["disk"], optional: "500ms" },
  },
});
```

| Word         | Says                                                                                                                  |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| `part`       | Anything with `start` and `dispose`. Both may be missing, and both are called without arguments                       |
| `needs`      | What has to be up before it starts, and stays up until it ended                                                       |
| `within`     | For what is needed. When its start took this long, it counts as failed. `"10s"` if you say nothing                    |
| `optional`   | The app waits so long for it and goes on without it. `"0s"` is no waiting. Something is either `within` or `optional` |
| `endsWithin` | How long [its end](#the-end) may take. If you say nothing, it has whatever time the app has                           |
| `provide`    | [Its provider](./react.md#providers), for an app with React                                                           |

A time is a string, such as `"250ms"`, `"5s"` or `"2m"`. Whoever looks at a splash waits for `optional: "500ms"` too, and only `"0s"` is no waiting.

## What is a part

A part is up when what its `start` gives back is there: at once, or when the promise resolves. It failed when `start` throws or rejects. So these are all parts:

```ts
import { Dawn } from "@priemskiyyy/dawn";
import { analytics, prices, tracker } from "src/libraries";

export const app = new Dawn({
  parts: {
    // As it is, because it has `start` and `dispose`.
    analytics: { part: analytics },
    // Its `start` wants something, so you write the call.
    prices: { part: { start: () => prices.start({ currency: "EUR" }) } },
    // It has other names.
    tracker: {
      part: { start: () => tracker.start(), dispose: () => tracker.stop() },
    },
    // Only something to end.
    timer: { part: { dispose: () => clearInterval(1) } },
  },
});
```

**A library with other names does not compile, and the message says what to write.** With `stop` and no `dispose`, nobody would end it:

```ts expect-error=TS2322
import { Dawn } from "@priemskiyyy/dawn";
import { tracker } from "src/libraries";

export const app = new Dawn({ parts: { tracker: { part: tracker } } });
```

```text
It has "stop" and no "dispose", so nobody would end it. Write { start: () => it.start(), dispose: () => it.stop() }
```

The same goes for one that has `connect`, `open` or `init` and no `start`, unless that wants something, for a server that nobody lets [`listen`](./servers.md#listen), for a function that nobody calls, a class without `new`, and a promise. Dawn knows the names that most libraries have, and takes any other one as it is. So look for `start` and `dispose` when you add one.

If it is right as it is, wrap it: `part: { start: () => tracker.start() }`.

## Order

What needs nothing starts at once, all at the same time. The rest starts as soon as everything it needs is up. Nothing else has a say in it, and above all not the order in the list.

What needs no waiting is up before `start()` comes back. An app that is quick shows no splash at all, not even for a moment.

These are told when the list is made, by throwing:

| Mistake                                                                              | Message                                                                             |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Two parts wait for each other                                                        | `Dawn: "b" needs "c" needs "b". That is a circle.`                                  |
| Something needed needs what the app may miss                                         | `Dawn: "page" needs "flags", and "flags" is optional. Make both optional, or none.` |
| A name that is not there                                                             | `Dawn: "a" needs "x", and there is no such part.` TypeScript says it before         |
| A time that is none, such as `"-5s"`, or more than a timer can wait, such as `"25d"` | `Dawn: "-5s" is no time. Write "2s", "12h" or "7d", at most 24 days.`               |

**What needs something that the app can do without** cannot wait for that alone, because it may never come. Put the optional one into [a Dawn of its own](#a-dawn-inside-of-a-dawn). That one is always there, after half a second at the latest, with the flags or without them:

```ts
import { Dawn } from "@priemskiyyy/dawn";
import { flags, prices } from "src/libraries";

const settled = new Dawn({
  parts: { flags: { part: flags, optional: "500ms" } },
});

export const app = new Dawn({
  parts: {
    flags: { part: settled },
    prices: {
      part: { start: () => prices.start({ currency: "EUR" }) },
      needs: ["flags"],
    },
  },
});
```

## Something fails

| What                       | Then                                                                          |
| -------------------------- | ----------------------------------------------------------------------------- |
| Something needed fails     | The app has `failed`. What does not need it goes on, so that a retry is quick |
| Something needed hangs     | The same, after `within`                                                      |
| Something optional fails   | The app goes on. The part is in `without`                                     |
| Something optional hangs   | The same, after the time in `optional`                                        |
| What it needs was given up | It is given up too, and nobody waits for it                                   |

`onError` hears of each part that breaks, or that is needed and takes too long, with `during` for whether it was the start or the end. It hears nothing of what is optional and only late, and nothing of whoever could not start because of another one: `explain()` says that.

**`start()` again is the retry.** It starts what failed and leaves alone what is up, also for something optional. When the network is back, that is one line:

```ts
import { app } from "src/app";

window.addEventListener("online", () => {
  app.start();
});
```

What was given up once never holds the splash again. What comes up after its time was over is up, and the screen for failures goes away by itself.

## What it is now

```ts
import { app } from "src/app";

const stop = app.subscribe(() => {
  const now = app.now();

  if (now.status === "starting") {
    console.log("still waiting for", now.waiting);
  }
});

console.log(app.explain());
stop();
```

| Status     | With       | Means                                                                     |
| ---------- | ---------- | ------------------------------------------------------------------------- |
| `idle`     |            | Nobody called `start` yet                                                 |
| `starting` | `waiting`  | It waits for these                                                        |
| `ready`    | `without`  | It runs. These optional parts are not up. The list gets shorter by itself |
| `failed`   | `problems` | These did not start, each with its error                                  |
| `ended`    |            | For good. Make a new one                                                  |

`without` has only names. **Why something is missing is in `app.explain()`.** It has one row for each part: its `status`, `from` when and how long it `took`, `why` it is not up, and `isBlocking` for whether the app was ready only because of it. [`waterfall`](./testing.md#where-the-time-went) draws that.

| A part is  | When                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| `waits`    | What it needs is not up, also when that failed. `why` says for whom it waits. Or nobody called `start` yet |
| `starting` | Its `start` is not over. That can be long after the app went on without it                                 |
| `up`       | It is there                                                                                                |
| `failed`   | Its `start` failed or took too long. `why` says it                                                         |
| `ended`    | It was up, and is gone                                                                                     |

## The end

`dispose` ends everything, whoever needs something before what it needs, and at the same time where that is possible. It answers with what did not end well, and `[]` is good.

After the time you gave, which is ten seconds if you say nothing, whatever is left is told to go at once, and nobody waits for it. What came up goes down once, also when it came up in the middle of the end. An app that ended does not start again.

**One that hangs takes the time of all the others.** They still go, but at once and in no order. `endsWithin` gives it less, and then what it needs ends as it should:

```ts
import { Dawn } from "@priemskiyyy/dawn";
import { analytics, disk } from "src/libraries";

export const app = new Dawn({
  parts: {
    disk: { part: { start: disk.ready, dispose: disk.dispose } },
    // It sends what is left, and may have no network for that.
    analytics: { part: analytics, needs: ["disk"], endsWithin: "2s" },
  },
});
```

**A start that is not over is waited for,** because it may still open something. That is until its own time is over: `within` for what is needed, and ten seconds for what is optional. If it still hangs then, the answer of `dispose` names it. What `start` has named already is not named again. One that can be stopped is told so by a part beside it, that nothing needs. `onError` hears that it was stopped:

```ts
import { Dawn } from "@priemskiyyy/dawn";

export const createApp = () => {
  const end = new AbortController();

  return new Dawn({
    parts: {
      prices: {
        part: { start: () => fetch("/prices", { signal: end.signal }) },
        optional: "0s",
      },
      end: { part: { dispose: () => end.abort() } },
    },
  });
};
```

## A Dawn inside of a Dawn

An app is a part like any other. Write it as it is, without anything around it:

```ts
import { Dawn } from "@priemskiyyy/dawn";
import { flags, session } from "src/libraries";

const shop = new Dawn({
  parts: { flags: { part: flags, optional: "500ms" } },
  onError: ({ part, error }) => console.error("shop", part, error),
});

export const app = new Dawn({
  parts: {
    session: { part: session },
    shop: { part: shop, needs: ["session"] },
  },
});
```

- It is up when it is `ready`, and failed when it has `failed`.
- The time of the outer app counts at the end. If something in there hangs, you hear its name: `"shop" did not end within 25s, waiting for "jobs"`.
- Two apps that have the same beginning share one: a function that gives back a new Dawn, and is a part in both.
- Give it its own `onError`. The outer one only hears why the whole of it failed, and nothing about what is optional in there.

<details>
<summary>The files that stand for your own app</summary>

```ts
// src/libraries.ts
export const analytics = { start: () => {}, dispose: async () => {} };
export const session = { start: async () => {}, dispose: () => {} };
export const flags = { start: async () => {} };
export const disk = { ready: async () => {}, dispose: () => {} };
export const tracker = { start: () => {}, stop: () => {} };
export const prices = {
  start: async (_options: { currency: string }) => {},
};
```

```ts
// src/app.ts
import { Dawn } from "@priemskiyyy/dawn";

export const app = new Dawn({ parts: {} });
```

</details>
