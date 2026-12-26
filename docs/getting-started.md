---
title: Getting started
description: "Write down what your app is made of, start it, and show what is there."
---

# Getting started

> Not published yet. This is how it will be.

```sh
pnpm add @priemskiyyy/dawn @priemskiyyy/dawn-react
```

Without React, the core alone is enough. It needs TypeScript 5.7 or newer, or none at all.

## 1. Write down the parts

```ts
// src/app.ts
import { Dawn } from "@priemskiyyy/dawn";
import { createDisk } from "src/createDisk";
import { loadOffers } from "src/loadOffers";

export const createApp = () => {
  const disk = createDisk();

  return new Dawn({
    parts: {
      disk: { part: disk },
      session: { part: { start: () => disk.read("user") }, needs: ["disk"] },
      offers: { part: { start: loadOffers }, optional: "500ms" },
    },
    onError: ({ part, error }) => console.error(part, error),
  });
};

export const app = createApp();
```

- **A part** is anything with `start` and `dispose`. It is up when what `start` gives back is there.
- **`needs`** is the whole order. The order in the list only says which provider is outside.
- **`optional`** says how long the app waits for something it can do without.
- **`onError`** hears of everything that breaks, also of what is optional. What is only late stands in `without`, and `explain()` says why.

Export `createApp` beside `app`. Tests need a new one each time.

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

```ts
// src/loadOffers.ts
/** This one is always offline, so that you can see what happens. */
export const loadOffers = async (): Promise<string[]> => {
  throw new Error("offline");
};
```

## 2. Start it

`start` never rejects. It answers with what the app is now:

```ts
// src/main.ts
import { app } from "src/app";
import { match } from "ts-pattern";

const now = await app.start();

const line = match(now)
  .with({ status: "ready" }, ({ without }) => `without ${without.join(", ")}`)
  .with({ status: "failed" }, ({ problems }) =>
    problems.map(({ part, error }) => `${part}: ${error}`).join(", "),
  )
  .with({ status: "ended" }, () => "somebody ended it")
  .exhaustive();

console.log(line); // "without offers"
```

The `match` is from [`ts-pattern`](https://github.com/gvergnaud/ts-pattern), and an `if` is as good. Whoever forgets `failed` hears it from the compiler.

In an app with React you do not write this. [The provider](./react.md) shows the splash, the failure, or the app.

## 3. End it

```ts
import { app } from "src/app";

const problems = await app.dispose("5s");

console.log(problems); // [] is good
```

A server does this with [`run`](./servers.md). A page or a phone mostly never ends its app: it is just gone.

## 4. Break it

```ts
// src/app.test.ts
import { attack } from "@priemskiyyy/dawn/testing";
import { createApp } from "src/app";
import { expect, test } from "vitest";

test("nothing breaks when one of them is slow, fails or ends late", async () => {
  const create = () => createApp().with({ offers: { start: async () => [] } });

  expect(await attack(create, { slow: 10 })).toEqual([]);
});
```

`with` gives you the same app with a stand-in, because a part that never starts would hide what you want to see.

Take the `needs: ["disk"]` away, and it says: `"session" breaks when "disk" is slow. Does it need "disk"?` With a disk that always takes its time, it breaks without any help. Then it says: `"session" does not start, and nothing was wrong yet: Error: the disk is not open`.

## Next

- [The list](./parts.md), word by word
- [Accounts](./accounts.md), for what belongs to whoever is signed in
- [Testing](./testing.md)
