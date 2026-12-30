---
title: Libraries
description: "How each library of the family is a part, what a library needs to fit as it is, and what some of them mean by started."
---

# Libraries

A library fits as it is when it has `start` and `dispose`, both work without arguments, and what `start` gives back is there when the library is. Dawn knows none of them by name.

## The family

| Library                         | Part                                                                        |
| ------------------------------- | --------------------------------------------------------------------------- |
| Anchor, Beacon, Flare, Junction | As it is: `{ part: anchor }`                                                |
| Pulse, Trace                    | As it is                                                                    |
| Gloss, Iris, Perk, Shift, Tact  | As it is                                                                    |
| Chime                           | [With one line around `start`](#one-that-answers-that-it-failed)            |
| Silo                            | `{ start: silo.ready, dispose: silo.dispose }`                              |
| Reach                           | `{ start: () => reach.start().ready, dispose: reach.dispose }`              |
| Prism                           | `{ start: () => prism.start({ context }), dispose: () => prism.dispose() }` |
| Simulcast                       | [Eight lines](#one-whose-start-gives-back-its-end), because of how it ends  |
| A worker of Relay               | `{ start: () => worker.start(), dispose: () => worker.stop() }`             |

This is run and not only read. [One app of sixteen of them](https://github.com/priemskiyyy/dawn/blob/main/tests/family/src/createApp.ts), from npm and with their own mocks, is attacked with every test run. A worker of Relay runs in [a small shop](https://github.com/priemskiyyy/dawn/blob/main/tests/server/src/shop.ts) with a real PostgreSQL.

## One that answers that it failed

Dawn hears of a failure when `start` throws or rejects. Chime does neither: it answers `{ status: "failed", error }`, and without this line it would be up without its notifications.

```ts
// src/orThrow.ts
export const orThrow = (answer: { status: string; error?: unknown }) => {
  if (answer.status === "failed") {
    throw answer.error;
  }
};
```

```text
{ start: async () => orThrow(await chime.start()), dispose: chime.dispose }
```

Gloss answers in the same way when the words of a language did not come. It shows the texts of your source language then and tells its own `onError`, so most apps leave it as it is.

## One whose `start` gives back its end

```ts
// src/createLive.ts
import type { RealtimeClient } from "@priemskiyyy/simulcast";

export const createLive = (client: Pick<RealtimeClient, "connect">) => {
  let disconnect = () => {};

  return {
    start: () => {
      disconnect = client.connect();
    },
    dispose: () => {
      disconnect();
    },
  };
};
```

## A provider that starts its library

[Every provider is there from the beginning](./react.md#providers), and two of them start their library when they are: the one of Simulcast connects, and the one of Beacon starts its session. Both do it before the parts they need are up. After that:

- Simulcast connects a second time when Dawn starts the part, because a new `connect()` replaces the last one.
- Beacon ends when React unmounts its provider, and Dawn goes on saying that it is up.

So tell both that Dawn does it. Their hooks work as before.

```tsx
// src/live.tsx
import type { Beacon } from "@priemskiyyy/beacon";
import { BeaconProvider } from "@priemskiyyy/beacon-react";
import type { RealtimeClient } from "@priemskiyyy/simulcast";
import { RealtimeProvider } from "@priemskiyyy/simulcast-react";
import type { ReactNode } from "react";
import { createLive } from "src/createLive";

export const createLiveParts = (client: RealtimeClient, beacon: Beacon) => ({
  live: {
    part: createLive(client),
    provide: (children: ReactNode) => (
      <RealtimeProvider client={client} session={{ enabled: false }}>
        {children}
      </RealtimeProvider>
    ),
  },
  updates: {
    part: beacon,
    provide: (children: ReactNode) => (
      <BeaconProvider beacon={beacon} start={false}>
        {children}
      </BeaconProvider>
    ),
  },
});
```

## Up is not always well

A part is up when its `start` says so, and some libraries mean less by that than your app does.

**Anchor** also starts when its provider does not answer, and says `unavailable`. An app that cannot go on without knowing who is there wants a failure with a retry:

```ts
// src/startSession.ts
import type { Anchor } from "@priemskiyyy/anchor";

export const startSession = async <User, Native>(
  anchor: Anchor<User, Native, never>,
) => {
  await anchor.start();

  if (anchor.session.get().status === "unavailable") {
    await anchor.sync();
  }
};
```

**Silo** is ready also when a storage cannot be read, and shows the fallbacks. Its `onError` hears why. When that is a failure for you, call `silo.reload()` after `silo.ready()`, which rejects.

**Reach** is ready when it knows whether there is a network, and not when there is one. So it is `optional: "0s"` almost always.

## With an account

Some libraries want to know who it is. They are parts of [an account](./accounts.md):

| Library | In `each: (id) => …`                                                                                                       |
| ------- | -------------------------------------------------------------------------------------------------------------------------- |
| Flare   | `{ start: () => flare.user({ id }), dispose: () => flare.user(null) }`                                                     |
| Trace   | `{ start: () => trace.user({ id }), dispose: () => trace.user(null) }`                                                     |
| Perk    | `{ start: () => perk.identity(id), dispose: () => perk.identity(null) }`, and Perk itself is a part that the account needs |
| Tact    | `{ start: () => tact.start(id), dispose: () => tact.start() }`                                                             |

## For whoever writes a library

Give it `start` and `dispose` without arguments. Then:

1. `start` gives back a promise that resolves when somebody can use it, or nothing when that is at once. It rejects when it could not start.
2. **`start` works again after it failed.** That is the retry.
3. `dispose` also works when `start` is not over yet, and resolves when everything is let go.
4. Its provider renders before `start` is over.

`attack` in your own tests says whether that is so.
