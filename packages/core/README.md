# @priemskiyyy/dawn

The core of [Dawn](https://github.com/priemskiyyy/dawn): starts everything an app is made of in the right order, and ends it in the other one. It depends on nothing, and runs in a browser, on a phone and on a server.

> Not published yet, and not seen on a real phone. [What was checked](https://github.com/priemskiyyy/dawn/blob/main/docs/verification.md).

```ts
import { Dawn } from "@priemskiyyy/dawn";

const values = new Map<string, string>();

const disk = {
  start: async () => {
    values.set("user", "ada");
  },
  dispose: () => values.clear(),
};

const app = new Dawn({
  parts: {
    disk: { part: disk },
    // It starts when the disk is up, and has failed after five seconds.
    session: {
      part: { start: () => values.get("user") },
      needs: ["disk"],
      within: "5s",
    },
    // The app waits half a second for these, and goes on without them.
    offers: { part: { start: () => fetch("/offers") }, optional: "500ms" },
  },
  onError: ({ part, error }) => console.error(part, error),
});

const now = await app.start();

if (now.status === "ready") {
  console.log("without", now.without);
}

if (now.status === "failed") {
  // It never throws. `app.start()` again starts only what is not up.
  console.log("did not start", now.problems);
}

// Backwards, and [] is good.
console.log(await app.dispose("5s"));
```

A part is anything with `start` and `dispose`. A list that cannot work is told when it is made, and a library that does not fit does not compile, with a sentence that says what to write.

`follow` starts parts for whoever is signed in, and ends them before the next one comes:

```ts
import { follow } from "@priemskiyyy/dawn";

const session = {
  get: (): string | null => "ada",
  subscribe: (_listener: () => void) => () => {},
};

export const account = follow({
  source: session,
  id: (user) => user,
  each: (user) => ({
    start: () => console.log("messages of", user),
    dispose: () => console.log("closed"),
  }),
});
```

`@priemskiyyy/dawn/node` ends a server in order at SIGTERM, and `@priemskiyyy/dawn/testing` breaks an app on purpose:

```ts
import { createServer } from "node:http";
import { Dawn } from "@priemskiyyy/dawn";
import { listen, run } from "@priemskiyyy/dawn/node";
import { attack } from "@priemskiyyy/dawn/testing";

const createApp = () =>
  new Dawn({ parts: { http: { part: listen(createServer(), 3000) } } });

// What breaks when a part is slow, fails, or ends late. Empty is good.
console.log(await attack(createApp));

await run(createApp(), { within: "25s" });
```

[The list](https://github.com/priemskiyyy/dawn/blob/main/docs/parts.md) word by word, [accounts](https://github.com/priemskiyyy/dawn/blob/main/docs/accounts.md), [servers](https://github.com/priemskiyyy/dawn/blob/main/docs/servers.md) and [testing](https://github.com/priemskiyyy/dawn/blob/main/docs/testing.md). For React there is [`@priemskiyyy/dawn-react`](https://github.com/priemskiyyy/dawn/tree/main/packages/react), and for the command line [`@priemskiyyy/dawn-cli`](https://github.com/priemskiyyy/dawn/tree/main/packages/cli).
