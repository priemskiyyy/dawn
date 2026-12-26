---
title: Servers
description: "A server that ends in order: run, listen, jobs, health checks and WebSockets."
---

# Servers

```ts
// src/server.ts
import { createServer } from "node:http";
import { Dawn } from "@priemskiyyy/dawn";
import { listen, run } from "@priemskiyyy/dawn/node";
import { answer, sql, worker } from "src/backend";

export const app = new Dawn({
  parts: {
    db: { part: { start: () => sql`select 1`, dispose: () => sql.end() } },
    jobs: {
      part: { start: () => worker.start(), dispose: () => worker.stop() },
      needs: ["db"],
    },
    http: { part: listen(createServer(answer), 3000), needs: ["db", "jobs"] },
  },
});

await run(app, { within: "25s" });
```

`needs` says how it ends too. `http` needs the jobs and the database, so it goes first: nothing new comes in while the rest is still there.

```text
ready in 41 ms
SIGTERM, so it ends
```

When something optional is missing, the first line says so. If it failed, another one says why:

```text
ready in 512 ms, without flags
flags did not start: Error: offline
```

## `run`

It starts the app, and ends it when somebody asks the process to stop, with SIGTERM or with Ctrl-C.

| What happens                   | It says                                                              | It goes with |
| ------------------------------ | -------------------------------------------------------------------- | ------------ |
| Everything ended well          | `SIGTERM, so it ends`                                                | 0            |
| Something did not end          | `jobs did not end well: Error: Dawn: "jobs" did not end within 25s.` | 1            |
| Something needed did not start | `db did not start: Error: …`, and then `failed, so it ends`          | 1            |
| Somebody asks a second time    | `SIGINT while it ends, so it goes now`                               | 1            |

| Option   | Says                                                                                                                                                                                          |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `within` | How long the end may take. `"25s"` if you say nothing. **Stay below the time after which your platform kills the process:** 30 seconds in Kubernetes, and 10 in Docker, so write `"8s"` there |
| `say`    | Where these lines go. The console, if you say nothing                                                                                                                                         |

It resolves when the server is ready. When it did not start, or a signal asked it to stop before that, the process goes, and what you wrote below it does not run.

**One part that hangs takes the time of all the others.** Give it `endsWithin: "5s"` in the list, and the database still closes after everything that needs it. [More about the end](./parts.md#the-end).

### Stop it from inside

Give the process its own signal. It goes with `process.exitCode`, if you set one. So an error that nobody caught ends the server in order, and still counts as a crash. Call this right above `await run(app)`:

```ts
import type { Dawn } from "@priemskiyyy/dawn";

export const endWhenItCrashes = (app: Dawn) => {
  process.on("uncaughtException", (error) => {
    console.error(error);
    process.exitCode = 1;

    // Not for the next error, because a second signal means at once.
    if (app.now().status !== "ended") {
      process.emit("SIGTERM");
    }
  });
};
```

A script that runs once needs no `run`: `await app.start()`, do the work, and `await app.dispose()`.

## `listen`

It makes a part from a server of Node: from `node:http`, `node:https`, `node:http2` or `node:net`. It is up when it listens, and a port that is taken is a failure.

| Write                                               | It listens                                              |
| --------------------------------------------------- | ------------------------------------------------------- |
| `listen(server, 3000)`                              | On this port, for everybody                             |
| `listen(server, { port: 3000, host: "127.0.0.1" })` | Only where you say                                      |
| `listen(server, () => settings.port)`               | On what another part has read. It `needs` that one then |

At the end it takes nothing new and answers what it has begun. It closes connections that only wait, also those where a browser asked nothing yet, and it tells everybody else to go after their answer. Somebody who stops in the middle of a request holds it until `within`.

**Hono** gives you such a server:

```ts
import { createAdaptorServer } from "@hono/node-server";
import { Dawn } from "@priemskiyyy/dawn";
import { listen, run } from "@priemskiyyy/dawn/node";
import { Hono } from "hono";

const routes = new Hono();

const app = new Dawn({
  parts: {
    http: { part: listen(createAdaptorServer({ fetch: routes.fetch }), 3000) },
  },
});

const isReady = (): boolean => app.now().status === "ready";

routes.get("/health", (context) => context.text("", isReady() ? 200 : 503));

await run(app);
```

For Express, write `listen(createServer(express), 3000)`.

## A health check

`app.now().status === "ready"` is all of it.

The app holds the server and the server reads the app, and TypeScript goes round in circles there. **The written `: boolean` above is what ends that.**

From the SIGTERM on it is `ended`, but the port closes in the same moment, so nobody hears that 503. Whoever sends you requests may go on for some seconds, and those are refused. Kubernetes does that, and so does a load balancer that asks every few seconds. **A part that needs `http` and takes its time to end keeps the port open for them.** Everything is still answered then, and `/health` says 503:

```ts
import { createServer } from "node:http";
import { setTimeout as wait } from "node:timers/promises";
import { Dawn } from "@priemskiyyy/dawn";
import { listen, run } from "@priemskiyyy/dawn/node";
import { answer } from "src/backend";

await run(
  new Dawn({
    parts: {
      http: { part: listen(createServer(answer), 3000) },
      // As long as your load balancer needs to hear it.
      notice: { part: { dispose: () => wait(5_000) }, needs: ["http"] },
    },
  }),
);
```

## WebSockets

A WebSocket is no request that is over at some point, so `listen` would wait for it until `within`. Close them in a part of their own that needs `http`, because then it ends first:

```ts
import { createServer } from "node:http";
import { Dawn } from "@priemskiyyy/dawn";
import { listen, run } from "@priemskiyyy/dawn/node";

const server = createServer();
const sockets = new Set<{ close: (code: number) => void }>();

await run(
  new Dawn({
    parts: {
      http: { part: listen(server, 3000) },
      sockets: {
        part: {
          dispose: () => {
            for (const socket of sockets) {
              socket.close(1001);
            }
          },
        },
        needs: ["http"],
      },
    },
  }),
);
```

## Where it runs

Node 22 and newer, Bun and Deno. There is nothing for Cloudflare Workers, because nothing starts there.

<details>
<summary>The file that stands for your own server</summary>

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
