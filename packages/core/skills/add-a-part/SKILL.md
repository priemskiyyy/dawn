---
name: add-a-part
description: "Use when an app or a server with `@priemskiyyy/dawn` gets something new that starts, connects, opens, loads or has a provider: a library, an SDK, a database, a worker, a session, flags, analytics. Also when something is started in a module, in a `useEffect` or in `main`, when a splash hangs or flickers, when something is read before it is there, when a server drops work at a deploy, or when the next account sees what belonged to the last one. Not for something that happens each time a screen opens, and not for Cloudflare Workers or Effect."
metadata:
  purpose: "Teach that every new library is a part in one list, how to write its line, what belongs to an account, and that attack runs in the tests."
  type: core
  library: "@priemskiyyy/dawn"
  library_version: "0.2.0"
sources:
  - src/types/Entry.ts
  - src/types/DawnOptions.ts
  - src/types/FollowOptions.ts
  - src/utils/Dawn.ts
  - src/testing/attack.ts
  - priemskiyyy/dawn:docs/parts.md
  - priemskiyyy/dawn:docs/accounts.md
  - priemskiyyy/dawn:docs/libraries.md
  - priemskiyyy/dawn:docs/testing.md
requires: []
---

# Adding a part

## Rules

- **Every new library is a part** in the one `new Dawn({ parts })` of the app. Never start one in a module, in a `useEffect` or in `main`.
- **`attack` runs in the tests**, over a `createApp` that makes everything anew. Add the part, run it, and write down each `needs` that it asks for. Never raise its limits to make it silent.
- `needs` is the only order. The order of the list only says which provider is outside.
- When its end talks to a server, such as one that sends what is left, give it `endsWithin: "2s"`. One that hangs takes the time of all the others otherwise.
- Decide for each part whether the app can do without it. Then it is `optional`, with the time that a person would wait for it. `"0s"` is no waiting.
- What is needed has a `within` that fits: `"5s"` for a disk or a session on a phone.
- What belongs to whoever is signed in goes into `follow`, and not into the list of the app.
- Use the library as it is, `{ part: it }`, and write a call only where TypeScript or the table below asks for it.
- Never write `as`, `any` or `@ts-expect-error` to get a part in. The message says what to write instead.
- Never call `dispose` in a component. React unmounts for reasons of its own.

## Is it a part at all?

| What it is                                                   | Then                                   |
| ------------------------------------------------------------ | -------------------------------------- |
| It connects, opens, loads, listens or registers something    | A part                                 |
| It is only a provider, such as for a theme or for safe areas | A line with only `provide`             |
| It has to be let go at the end, and starts nothing           | A part with only `dispose`             |
| It is there for one account                                  | A part in `each` of `follow`           |
| A screen loads it when it opens                              | No part. That is a query               |
| It happens each time somebody comes back to the app          | No part. That is an event of the phone |

## A new one, step by step

1. **Make it in `createApp`,** beside the others, so that each test gets its own.
2. **Add its line.** As it is, or with the call from the table of libraries below.
3. **`needs`:** what it reads or calls while it starts, and while it ends.
4. **`optional` or `within`.** Ask what somebody sees when it never answers.
5. **`provide`,** if it has a provider. That provider has to work before the part is up.
6. **Run the tests.** `attack` finds the `needs` that you forgot.

```ts
// src/createApp.ts
import { Dawn } from "@priemskiyyy/dawn";
import { createDisk, createOffers, createSession } from "src/services";

export const createApp = () => {
  const disk = createDisk();
  const session = createSession(disk);
  const offers = createOffers();

  return new Dawn({
    parts: {
      disk: { part: disk, within: "5s" },
      session: { part: session, needs: ["disk"], within: "5s" },
      // The new one. Its start wants something, so the call is written out.
      offers: {
        part: { start: () => offers.load("EUR"), dispose: offers.close },
        needs: ["session"],
        optional: "500ms",
      },
    },
    onError: ({ part, error, during }) => console.error(part, during, error),
  });
};
```

```ts
// src/app.ts
import { createApp } from "src/createApp";

export const app = createApp();

declare module "@priemskiyyy/dawn-react" {
  interface Register {
    app: typeof app;
  }
}
```

```tsx
// src/Root.tsx
import type { FailedProps } from "@priemskiyyy/dawn-react";
import { DawnProvider } from "@priemskiyyy/dawn-react";
import { app } from "src/app";

// Not in place below, or it begins anew with each render.
const Failed = ({ retry }: FailedProps) => (
  <button onClick={retry}>Try again</button>
);

export const Root = () => (
  <DawnProvider app={app} splash={<p>One moment</p>} failed={Failed}>
    <p>Your notes</p>
  </DawnProvider>
);
```

`Register` has to be an `interface`. With a `type` the hooks know no names. Without React, leave both out.

## Libraries that are no part as they are

| Library                                                                       | Its line                                                                              |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Anchor, Beacon, Flare, Gloss, Iris, Junction, Perk, Pulse, Shift, Tact, Trace | They are: `{ part: anchor }`                                                          |
| Silo                                                                          | `{ part: { start: silo.ready, dispose: silo.dispose } }`                              |
| Reach                                                                         | `{ part: { start: () => reach.start().ready, dispose: reach.dispose } }`              |
| Prism                                                                         | `{ part: { start: () => prism.start({ context }), dispose: () => prism.dispose() } }` |
| Its `start` answers `{ status: "failed" }`, as Chime does                     | Throw the `error` that it answers. Dawn hears only what throws or rejects             |
| It has `stop`, `close` or `end`                                               | `{ part: { start: () => it.start(), dispose: () => it.stop() } }`                     |
| Another Dawn                                                                  | `{ part: shop }`. Never `{ start: () => shop.start() }`, because that never fails     |
| A server of Node                                                              | `{ part: listen(server, 3000) }` from `@priemskiyyy/dawn/node`                        |

Look at what its `start` gives back. When that is not a promise, the part is up at once, and nobody waits for what goes on behind it.

## What belongs to an account

```ts
// src/createAccount.ts
import { follow } from "@priemskiyyy/dawn";
import { messages, session } from "src/account";

export const createAccount = () =>
  follow({
    source: session,
    // `null` is nobody. `undefined` is not known yet, and changes nothing.
    id: ({ isKnown, user }) => (isKnown ? user : undefined),
    each: (user) => ({
      start: () => messages.open(user),
      dispose: () => messages.close(),
    }),
    // They signed out. Not when the app just ends.
    left: () => localStorage.removeItem("draft"),
    // The app starts, and nobody is there. Their session can have ended while it was closed.
    nobody: () => localStorage.removeItem("draft"),
    onError: (error) => console.error(error),
  });
```

Its line is `account: { part: createAccount(), needs: ["session"], optional: "1s" }`. A component asks for whom the parts are up with `useSyncExternalStore(account.subscribe, account.now)`. For several of them, `each` gives back a `new Dawn({ parts })`. Never answer `null` while the session is still asked or cannot be read: that signs somebody out in a tunnel.

## Test it

```ts
// src/createApp.test.ts
import { attack, createMockPart } from "@priemskiyyy/dawn/testing";
import { createApp } from "src/createApp";
import { expect, test } from "vitest";

test("nothing breaks when one of them is slow, fails or ends late", async () => {
  expect(await attack(createApp)).toEqual([]);
});

test("the app opens without offers", async () => {
  const offers = createMockPart();
  const app = createApp().with({ offers });

  const start = app.start();

  await expect.poll(() => offers.starts).toBe(1);
  offers.fail(new Error("offline"));

  expect(await start).toEqual({ status: "ready", without: ["offers"] });
});
```

Give `createApp` mocks for whatever costs money: `attack` starts the real parts many times.

## Common mistakes

- **`"offers" breaks when "session" is slow. Does it need "session"?`** Yes. Write it.
- **`"offers" cannot be started a second time`.** Its `start` keeps something from the first try. A retry has to work.
- **`"offers" does not start, and nothing was wrong yet`.** It breaks always. Mostly a mock is missing, or its `needs`.
- **`"page" needs "flags", and "flags" is optional.`** The app may go on without `flags`, so `page` cannot need it. Make both optional, or none. Or put `flags` into a `new Dawn` of its own, and let `page` need that one: it is there after the time in `optional`, with the flags or without them.
- **`attack(createApp)` finds nothing in an account.** It is one part for it. Attack what `each` gives back, too.
- **`createApp()` in a component.** Each render makes an app, and nobody ends the last one. Make it once, in a module.
- **Everything is needed, to be safe.** Then a server for offers that hangs keeps somebody from their notes. Make optional what they can do without.
- **Everything needs everything.** Then it is as slow as all of them together. `waterfall(app)` shows it: only what is `█` was waited for.
- **`failed` is written in place.** Then it begins anew with each render. Write it as a component of its own.
- **`run` and a WebSocket.** `listen` waits for it. Close them in a part that needs `http`.

The files that stand for your own code here:

```ts
// src/services.ts
export const createDisk = () => {
  let isOpen = false;

  return {
    start: async () => {
      isOpen = true;
    },
    read: () => {
      if (!isOpen) {
        throw new Error("the disk is not open");
      }

      return "ada";
    },
  };
};

export const createSession = ({ read }: { read: () => string }) => ({
  start: async () => read(),
});

export const createOffers = () => ({
  load: async (_currency: string) => {},
  close: () => {},
});
```

```ts
// src/account.ts
type Session = { isKnown: boolean; user: string | null };

export const session = {
  get: (): Session => ({ isKnown: true, user: "ada" }),
  subscribe: (_listener: () => void) => () => {},
};

export const messages = { open: async (_user: string) => {}, close: () => {} };
```
