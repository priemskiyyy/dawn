---
title: Accounts
description: "What starts and ends with whoever is signed in, and how follow keeps two of them apart."
---

# Accounts

Some parts belong to a person: their messages, their name in the reports, their connection. They start when somebody signs in, and end when they sign out. `follow` does that:

```ts
// src/createAccount.ts
import { Dawn, follow } from "@priemskiyyy/dawn";
import { drafts, messages, push, session } from "src/services";
import { match } from "ts-pattern";

export const createAccount = () =>
  follow({
    source: session,
    id: (state) =>
      match(state)
        .with({ status: "signed in" }, ({ user }) => user)
        .with({ status: "signed out" }, () => null)
        .with({ status: "asking" }, () => undefined)
        .exhaustive(),
    each: (user) =>
      new Dawn({
        parts: {
          messages: {
            part: {
              start: () => messages.open(user),
              dispose: () => messages.close(),
            },
          },
          push: {
            part: {
              start: () => push.login(user),
              dispose: () => push.logout(),
            },
            optional: "0s",
          },
        },
        onError: ({ part, error }) => console.error(part, error),
      }),
    left: () => drafts.clear(),
    nobody: () => drafts.clear(),
    onError: (error) => console.error(error),
  });
```

It is a part like any other, and it needs the session:

```ts
// src/app.ts
import { Dawn } from "@priemskiyyy/dawn";
import { createAccount } from "src/createAccount";
import { session } from "src/services";

export const app = new Dawn({
  parts: {
    session: { part: session },
    account: { part: createAccount(), needs: ["session"], optional: "1s" },
  },
});
```

| Word      | Says                                                                                                                   |
| --------- | ---------------------------------------------------------------------------------------------------------------------- |
| `source`  | Where to look: anything with `get` and `subscribe`                                                                     |
| `id`      | Who that is. `null` is nobody. `undefined` is not known yet, and changes nothing                                       |
| `each`    | What belongs to this one. A part, or a Dawn                                                                            |
| `left`    | They signed out, or somebody else came. It gets their id. Not when the app just ends. For what is stored on the device |
| `nobody`  | The app started, and nobody is there. For what an earlier run left behind                                              |
| `onError` | Hears of everything that goes wrong after the start. Without it, the console does                                      |

## What it promises

- **Two accounts are never there at once.** Everything of the last one has ended before anything of the next one starts. If it hangs, that takes ten seconds and not for ever, and `onError` hears of it. The same goes for a start, for `left` and for `nobody`. If ten seconds are not enough for a start, give back a Dawn, where each part says its own `within`.
- **Whoever came and went in between is never started.**
- **What takes no time starts and ends in the same moment that the session says so.** So the first screen of whoever signs in finds their name in the reports already. That is also so when they take the place of somebody else. If something of the last one needs time to end, that screen finds nobody yet. When their name in the reports should not wait for that, give it a `follow` of its own, as a second line in the list of the app.
- **Whoever signs out does not finish their start first.** A Dawn is told at once, and begins with none of its other parts. A single part has to come up before it can go.
- **`undefined` changes nothing.** A session that is read again, or a phone without a network, signs nobody out.
- **The end of the app is no sign out.** `left` is not called then, so what is stored stays. Whoever signs out right before the end did leave, and `left` is called.
- **A new token for the same person changes nothing**, because the id is the same.
- **What an earlier run left behind can go.** A session can end while the app is closed. Then nobody knows who that was, and `left` is not called. `nobody` is, once after each start, as soon as the session says that nobody is there. The app does not wait for it, and whoever signs in meanwhile does.

The app is ready when what belongs to whoever is there now is up. While `id` says `undefined`, that is nobody, and the app does not wait for an answer. So let the account need the session, as above: once that is up, it knows. Only an app that shows its screens without waiting for the session leaves that `needs` out, or a screen could be quicker than the account. What goes wrong with a later account is no failure of the app: `onError` hears of it. What does not end well together with the app is in the answer of `app.dispose()` as well.

## Whose parts are up

What `follow` gives back is a part, and it answers questions:

| Word        | Says                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------- |
| `now()`     | Whose parts are up: an id, or `null`. That can be later than the session says it            |
| `subscribe` | Calls you whenever `now()` is somebody else, or nobody                                      |
| `start()`   | Is the retry. It starts again what failed for whoever is there, also what is optional there |
| `flush()`   | Waits until nothing is on its way any more. For tests                                       |

`app.start()` asks it too, so [the line for `online`](./parts.md#something-fails) is enough for the parts of an account as well.

A screen that shows messages wants to know when they are open, and not when somebody signed in:

```tsx
// src/useAccount.ts
import { account } from "src/account";
import { useSyncExternalStore } from "react";

export const useAccount = () =>
  useSyncExternalStore(account.subscribe, account.now, account.now);
```

```ts
// src/account.ts
import { createAccount } from "src/createAccount";

export const account = createAccount();
```

## The two ways to say "nobody"

`null` and `undefined` are the one thing to get right here. While the session is still being asked, or cannot be read, the answer is `undefined`. If you say `null` then, a phone in a tunnel clears the drafts. End the `match` with `.exhaustive()`, and a new status of your session has to be decided and cannot be forgotten.

## Test it

`attack` starts and ends the whole account with your app, and does not look at the parts in there. So attack them alone, too:

```ts
// src/createAccount.test.ts
import { Dawn } from "@priemskiyyy/dawn";
import { attack } from "@priemskiyyy/dawn/testing";
import { messages } from "src/services";
import { expect, test } from "vitest";

const createParts = (user: string) =>
  new Dawn({
    parts: { messages: { part: { start: () => messages.open(user) } } },
  });

test("nothing of an account breaks when one of its parts is slow", async () => {
  expect(await attack(() => createParts("ada"))).toEqual([]);
});
```

In your app, `createParts` is what `each` gives back, so write that as a function of its own.

<details>
<summary>The file that stands for your own app</summary>

```ts
// src/services.ts
type Session =
  | { status: "asking" }
  | { status: "signed in"; user: string }
  | { status: "signed out" };

const listeners = new Set<() => void>();
const now: { session: Session } = { session: { status: "asking" } };

export const session = {
  start: async () => {
    now.session = { status: "signed in", user: "ada" };
    listeners.forEach((listener) => listener());
  },
  get: () => now.session,
  subscribe: (listener: () => void) => {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },
};

export const messages = { open: async (_user: string) => {}, close: () => {} };
export const push = { login: async (_user: string) => {}, logout: () => {} };
export const drafts = { clear: () => {} };
```

</details>
