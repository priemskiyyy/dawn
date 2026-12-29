---
title: Troubleshooting
description: "Every message of Dawn, and what to do when an app does not start, does not end, or starts twice."
---

# Troubleshooting

Ask Dawn first. `app.explain()` has a row for each part with its status and with `why` it is not up, and [`waterfall(app)`](./testing.md#where-the-time-went) draws it.

## The splash stays

| Look at                             | Because                                                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `app.now()`                         | `starting` has `waiting`, and those are the parts it waits for. After `within` it says `failed`, ten seconds if you say nothing |
| `idle`                              | Nobody started it. Outside of React nothing does that for you                                                                   |
| `ready`, and the splash still stays | On a phone it is the native one, and nobody took it away. [Around both screens](./phones.md#the-native-splash)                  |

## It is slow

Look at the `█` in `waterfall(app)`, and at nothing else. Then ask whether the app can do without that part: `optional: "0s"` is no waiting at all. A `needs` that is not true makes a chain out of what could start at once.

## It starts twice

- **Two apps.** A module that is loaded again, such as by Fast Refresh, makes a second one. So does a `createApp()` in a component.
- **A part that starts itself.** Some libraries connect when they are made. Make them in `start` then.
- **A provider that got another app.** It says so in the console: `this is another app, and the last one still runs`.
- **A retry.** A part that failed is started again, so its `start` has to put away what the last one left behind.

## It never comes back up after `dispose`

An app that ended does not start again. Make a new one with `createApp()`.

## When the list is made

These throw, because the list is wrong for everybody and always:

| Message                                                         | Means                                                                                            |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `"b" needs "c" needs "b". That is a circle.`                    | Neither could ever start. Mostly one of the two is two things                                    |
| `"page" needs "flags", and "flags" is optional.`                | The app would go on without `flags`, and `page` could never start. Make both optional, or none   |
| `"a" needs "x", and there is no such part.`                     | TypeScript says it before, except where the names come from somewhere else                       |
| `there is no part "perks".`                                     | `with` got a stand-in for something that is not in the list                                      |
| `"-5s" is no time. Write "2s", "12h" or "7d", at most 24 days.` | A time in `within`, `optional`, `endsWithin` or `dispose`. `"25d"` is more than a timer can wait |

## `onError` and `problems` say

| Message                                                   | Means                                                                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| An error that is not from Dawn                            | The part rejected with it, or threw it                                                                  |
| `"session" took longer than 5000 ms.`                     | It did not answer within its time. When it still comes, it is up, and the screen for failures goes away |
| `"shop" took longer than 10000 ms, waiting for "db".`     | A Dawn inside of this one waits, and that is for whom                                                   |
| `"jobs" did not end within 25s.`                          | Its `dispose` is not over. Mostly it waits for something that nobody told to stop                       |
| `"db" did not end within 25s, waiting for "jobs".`        | Nothing is wrong with `db`. It waited for `jobs`, and was told to go when the time was over             |
| `"prices" did not end, because its start is not over.`    | It never came up, so nobody can tell it to go. [How to stop it](./parts.md#the-end)                     |
| `"shop" did not end within 25s, waiting for "jobs".`      | `shop` is a Dawn, and `jobs` in there hangs                                                             |
| `it ended already, and does not start again.`             | Somebody called `start` after `dispose`                                                                 |
| `what belongs to an account failed.`                      | In the console, because `follow` has no `onError`                                                       |
| `what belongs to an account did not end within 10s.`      | What `each` gave back hangs, and the next one is let in. With `start`, it is told to go                 |
| `what cleans up after an account did not end within 10s.` | `left` or `nobody` hangs, and the next one is let in                                                    |
| `a listener failed.`                                      | In the console. A function that you gave to `subscribe` threw, and the others were still called         |

Each of them begins with `Dawn: `.

## React says

| Message                                             | Means                                                                                                                                          |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `useDawn was called outside the DawnProvider.`      | The component is not inside of it, or a bundler has `dawn-react` twice. The same for `useDawnStatus`                                           |
| `this is another app, and the last one still runs.` | In the console. Mostly `createApp()` is called in a component, so each render makes one, and none of them ever ends. Make it once, in a module |

## TypeScript says

| Message                                                       | Means                                                                                        |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `It has "stop" and no "dispose", so nobody would end it.`     | It would start and never end. The message has the line to write                              |
| `It has "ready" and no "start", so nobody would wait for it.` | The same for the start, such as with Silo                                                    |
| `It has "connect" and no "start", so nobody would start it.`  | The same, with the name that it has there                                                    |
| `It is a function, and nobody would call it.`                 | Mostly `createDisk` instead of `createDisk()`. The same for a class without `new`            |
| `It is a promise, so nobody would wait for it.`               | It began before the app did. Write `{ start: () => … }`, so that a retry is possible         |
| `Its "start" gives back { ready } and no promise`             | Such as with Reach. The app would be ready before it is                                      |
| `Its "start" gives back what another Dawn says`               | `start` of a Dawn never rejects, so nobody would hear that it failed. Write `{ part: app }`  |
| `Target signature provides too few arguments`                 | Its `start` wants something. Write the call: `{ start: () => prices.start({ … }) }`          |
| `What Register says is no app.`                               | Write `app: typeof app`, or `app: ReturnType<typeof createApp>`                              |
| `Property 'failed' is missing`                                | The provider wants a component for failures. Without one, nobody would ever leave the splash |
| The names of the parts are `string` in the hooks              | There is no `Register`, or it is a `type` and no `interface`                                 |

[All of them](https://github.com/priemskiyyy/dawn/blob/main/packages/core/contracts.messages.txt), as TypeScript writes them.

## A server does not go

- `run` names whoever hangs, and goes with 1.
- `http` hangs: something is still open, mostly [a WebSocket](./servers.md#websockets) or a stream.
- It says nothing at all and is gone: the platform killed it. `within` is longer than it waits. Docker waits for ten seconds only.
- It goes with 1 after `SIGTERM while it ends`: somebody asked twice.
- It hears no signal: in Docker, `npm start` or a shell in between can keep it. Start `node` itself.
