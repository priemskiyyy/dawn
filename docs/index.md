---
title: What Dawn is
description: "Starts everything an app is made of in the right order, and ends it in the other one."
---

# Dawn

**Starts everything an app is made of, in the right order, and ends it in the other one.** For the web, for phones and for servers.

::: info Seen on two phones
Everything here runs in Node, in Chrome, and in Hermes, the engine of React Native. Its example app ran on an iPhone 12 Pro and a Samsung Galaxy A14. [What was checked](./verification.md) says more.
:::

## Why it exists

Each library starts in three lines, and they are easy to write. Then they meet:

| What happens                                       | What it is like                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------- |
| The session reads the disk before it is open       | Somebody is signed out now and then, and nobody can repeat it       |
| The request for the flags hangs                    | The splash stays until they give up                                 |
| The order is the order of the imports              | It changes when somebody sorts them                                 |
| The screen for failures is outside of the provider | It has no words, no theme, and breaks itself                        |
| "Try again" starts everything a second time        | Two listeners, two connections, everything counted twice            |
| Somebody signs out and somebody else signs in      | The second one gets the messages of the first                       |
| The server is asked to stop                        | It closes the database first, and the job that still writes is lost |

None of these is a mistake of one library. Somebody has to know all of them, and that is all that Dawn does.

## How it decides

1. You write down each part, and what it `needs`.
2. Whatever needs nothing starts at once. The rest starts when what it needs is up.
3. The app is `ready` when everything needed is up, and when nobody waits any more for what is `optional`.
4. If something needed fails, or takes too long, the app has `failed` and says why. `start` again is the retry.
5. At the end it goes the same way back. Whoever needs something ends before it.

## What it is not

- **No container.** Your libraries stay modules that you import. Dawn only says when each one starts.
- **No router and no state.** It has one status, and it reads that off its parts.
- **Not for Cloudflare Workers**, because nothing starts there, and not for an app of Effect, which has layers.

[Getting started](./getting-started.md) takes five minutes.
