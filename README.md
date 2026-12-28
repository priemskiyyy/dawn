# Dawn

**Starts everything an app is made of, in the right order, and ends it in the other one.** For the web, for phones and for servers. It knows what the app can do without, and what belongs to whoever is signed in.

> Everything on this page runs, in Node, in Chrome, and in Hermes, the engine of React Native. Its example app ran on an iPhone 12 Pro and a Samsung Galaxy A14. [What was checked, and what was not](docs/verification.md).

An app opens a disk, reads a session, loads its words, asks for flags and connects to a server. Each of these is three lines. Together they are the part of the app that nobody wants to touch. Somebody reads the disk before it is open. A request hangs, and the splash stays for ever. The server closes its database while a job still writes. Dawn has one list for all of them.

Once it is published:

```sh
pnpm add @priemskiyyy/dawn @priemskiyyy/dawn-react
```

`src/` is an alias for your own folder in these examples. You do not need it.

Write down what your app is made of, once:

```tsx
// src/app.tsx
import { Dawn } from "@priemskiyyy/dawn";
import {
  createDisk,
  createFlags,
  createSession,
  createWords,
  report,
} from "src/services";
import { WordsContext } from "src/WordsContext";

export const createApp = () => {
  const disk = createDisk();

  return new Dawn({
    parts: {
      disk: { part: disk },
      words: {
        part: createWords(),
        needs: ["disk"],
        provide: (children, words) => (
          <WordsContext value={words}>{children}</WordsContext>
        ),
      },
      session: { part: createSession(disk), needs: ["disk"], within: "5s" },
      // Nice to have. The app waits half a second for it, and goes on without it.
      flags: { part: createFlags(), needs: ["session"], optional: "500ms" },
    },
    onError: ({ part, error }) => report(part, error),
  });
};

export const app = createApp();

declare module "@priemskiyyy/dawn-react" {
  interface Register {
    app: typeof app;
  }
}
```

A part is anything with `start` and `dispose`, so most libraries fit as they are. `needs` is the whole order: what can start at once does, and at the end whoever needs something goes before it.

Then start it, and show one of three things:

```tsx
// src/main.tsx
import { DawnProvider } from "@priemskiyyy/dawn-react";
import { createRoot } from "react-dom/client";
import { app } from "src/app";
import { Failed } from "src/Failed";
import { Notes } from "src/Notes";

// Before React, so that whatever is quick needs no splash.
app.start();

createRoot(document.body).render(
  <DawnProvider app={app} splash={<p>One moment</p>} failed={Failed}>
    <Notes />
  </DawnProvider>,
);
```

```tsx
// src/Failed.tsx
import type { FailedProps } from "@priemskiyyy/dawn-react";
import { use } from "react";
import { WordsContext } from "src/WordsContext";

/** Every provider is around it, so it has words and a theme also when nothing else works. */
export const Failed = ({ problems, retry }: FailedProps) => {
  const { say } = use(WordsContext);

  return (
    <main>
      <p>{say("offline", problems.map(({ part }) => part).join(", "))}</p>
      <button onClick={retry}>{say("again")}</button>
    </main>
  );
};
```

`failed` has to be there, or it does not compile. A part that hangs has failed after ten seconds, or after what you say in `within`. **So nobody looks at a splash for ever.**

A server is the same list, and it ends in order when it is asked to:

```ts
// src/server.ts
import { createServer } from "node:http";
import { Dawn } from "@priemskiyyy/dawn";
import { listen, run } from "@priemskiyyy/dawn/node";
import { answer, sql, worker } from "src/backend";

const app = new Dawn({
  parts: {
    db: { part: { start: () => sql`select 1`, dispose: () => sql.end() } },
    jobs: {
      part: { start: () => worker.start(), dispose: () => worker.stop() },
      needs: ["db"],
    },
    http: { part: listen(createServer(answer), 3000), needs: ["db", "jobs"] },
  },
});

await run(app);
```

At SIGTERM it takes nothing new, answers what it has begun, lets the jobs finish, closes the database, and goes with 0. If something hangs, it says what, and goes with 1.

And break it on purpose, in a test:

```ts
// src/app.test.ts
import { attack } from "@priemskiyyy/dawn/testing";
import { createApp } from "src/app";
import { expect, test } from "vitest";

test("nothing breaks when one of them is slow, fails or ends late", async () => {
  expect(await attack(createApp)).toEqual([]);
});
```

It complains in sentences: `"session" breaks when "disk" is slow. Does it need "disk"?` The same works [without a test](docs/testing.md#from-the-command-line): `dawn attack src/createApp.ts`. That one reads what Node reads, and [JSX with a little help](docs/testing.md#from-the-command-line).

<details>
<summary>The files that stand for your own app</summary>

```ts
// src/services.ts
export const report = (part: string, error: unknown) => {
  console.error(part, error);
};

export const createDisk = () => {
  const values = new Map<string, string>();

  return {
    start: async () => {
      values.set("user", "ada");
    },
    read: (key: string) => values.get(key) ?? null,
  };
};

export const createWords = () => {
  const words = new Map<string, string>();

  return {
    start: async () => {
      words.set("again", "Try again");
    },
    say: (key: string, about = "") => `${words.get(key) ?? key} ${about}`,
  };
};

export const createSession = (disk: ReturnType<typeof createDisk>) => ({
  start: async () => {
    disk.read("user");
  },
});

export const createFlags = () => {
  const on = new Set<string>();

  return {
    start: async () => {
      on.add("new editor");
    },
  };
};
```

```ts
// src/WordsContext.ts
import { createContext } from "react";

export const WordsContext = createContext({
  say: (key: string, about = "") => `${key} ${about}`,
});
```

```tsx
// src/Notes.tsx
import { useDawnStatus } from "@priemskiyyy/dawn-react";

export const Notes = () => {
  const now = useDawnStatus();
  const isPlain = now.status === "ready" && now.without.includes("flags");

  return <p>{isPlain ? "Your notes, without what is new" : "Your notes"}</p>;
};
```

```ts
// src/backend.ts
import type { RequestListener } from "node:http";

export const sql = Object.assign(
  async (_query: TemplateStringsArray): Promise<object[]> => [],
  { end: async () => {} },
);

export const worker = { start: () => {}, stop: async () => {} };

export const answer: RequestListener = (_request, response) => {
  response.end("hello");
};
```

</details>

## What it takes care of

- **The order is written down, and it is checked.** A circle, a name that is not there, or something needed that needs something optional is told when the list is made.
- **What is optional holds nobody up.** It may still come later, and `useDawnStatus` hears of it.
- **A retry starts only what is not up.** What comes up after its time was over is up, and the screen for failures goes away.
- **What came up goes down once,** also when it came up in the middle of the end.
- **What belongs to an account starts and ends with it.** [`follow`](docs/accounts.md) ends everything of the last one before the next one starts.
- **It never throws at you.** `start` and `dispose` answer, and a `match` over the answer does not compile without `failed`.
- **Mistakes do not compile, with a sentence that helps:** `It has "stop" and no "dispose", so nobody would end it.` [All of them](packages/core/contracts.messages.txt).
- **It says where the time went.** [`waterfall`](docs/testing.md#where-the-time-went) draws it, and marks what the app really waited for.

## Packages

| Package                                     | What it is                                                                                    |
| ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [`@priemskiyyy/dawn`](packages/core)        | The core. It depends on nothing. `/node` ends a server in order, and `/testing` breaks an app |
| [`@priemskiyyy/dawn-react`](packages/react) | The provider and two hooks, for the web and for React Native                                  |
| [`@priemskiyyy/dawn-cli`](packages/cli)     | The `dawn` command: `attack`, `stress`, `time` and `graph`                                    |

Coding agents find a skill in the core: [add a part](packages/core/skills/add-a-part/SKILL.md).

## Documentation

- [What Dawn is](docs/index.md) and [how to start](docs/getting-started.md)
- [The list](docs/parts.md), word by word
- [Accounts](docs/accounts.md), for what belongs to whoever is signed in
- [React and React Native](docs/react.md), with the native splash and with a server that writes pages
- [Servers](docs/servers.md), and how they end
- [Testing](docs/testing.md), with stand-ins, a clock, and a command that breaks your app
- [Libraries](docs/libraries.md), and how each one is a part
- [Troubleshooting](docs/troubleshooting.md), with every message
- [What was checked](docs/verification.md), and the list for real phones

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) says how the repository works.
