---
title: What was checked
description: "What each check of Dawn proves, what it does not, and the list for real phones."
---

# What was checked

Dawn runs in Node, Bun and Deno, in Chrome, Firefox and WebKit, on the renderer of React Native, in Hermes, and beside seventeen libraries that it was made for. Its example app ran on [an iPhone and an Android phone](#the-list-for-real-phones). **Nobody has used it in an app that people use.**

## Two versions of the rules

A test only finds what somebody thought of. So the rules exist twice. The real ones move parts from one state to the next while things happen. The other ones have no events at all: they say with arithmetic what an app has to be at any moment, from how long each part takes and what it needs.

Random apps then start, fail, hang, try again and end, some of them inside of each other and some inside of an account. Some parts take longer to end than they may. Random people sign in and out, and come back in the middle of an end, sometimes from inside of the code that starts or ends them. In each millisecond both versions have to say the same. When they do not, the app is made as small as possible, and that is the bug.

## What each check proves

| Check                                    | Command                | Proves                                                                                                                     | Does not prove                               |
| ---------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Two versions of the rules                | `pnpm test:laws`       | They agree in each millisecond of 5,000 random apps for each law, and of 200,000 with another seed every night             | An app that nobody made                      |
| Unit tests                               | `pnpm test:coverage`   | What the laws do not say, such as messages, listeners and stand-ins. Every line and every branch is reached                | What a real phone does                       |
| Beside the real libraries                | `pnpm test:unit`       | One app of sixteen libraries from npm, attacked and stressed                                                               | Their servers and SDKs. Those are stand-ins  |
| Mistakes on purpose                      | `pnpm test:mutation`   | Each of the planted mistakes makes a test fail                                                                             | A mistake that nobody planted                |
| Types                                    | `pnpm test:contracts`  | Each wrong use is refused with the message on record, on TypeScript 6 and 7                                                | An older one. 5.7 and 5.9 were tried by hand |
| No `any`                                 | `pnpm test:any`        | None of the public names, their types and their answers is `any`                                                           |                                              |
| Real processes                           | `pnpm test:unit`       | `run` with real signals, twice, during the start, and with something that hangs                                            | A cluster                                    |
| A real server                            | `pnpm test:server`     | Hono, a worker of Relay and PostgreSQL: a job and a request that are open at SIGTERM are both finished                     | Another framework or database                |
| A page in a browser                      | `pnpm test:browser`    | A page from a server, StrictMode, a retry, an account that changes. In Chromium here, and by hand in Firefox and WebKitGTK | Safari itself                                |
| React Native's renderer                  | `pnpm test:native`     | The example works, with stand-ins for the splash, the disk and the network                                                 | A phone. The renderer runs in Node           |
| Metro                                    | `pnpm test:metro`      | Metro finds every file for iOS and for Android, and Hermes compiles them                                                   | That the app runs. Nothing is started        |
| Hermes                                   | `pnpm test:hermes`     | 2,000 random apps are in Hermes what the arithmetic and Node say                                                           | It is run by hand, and not in the CI         |
| The packages, installed from their files | `pnpm test:package`    | They install, compile on TypeScript 6 and 7, run in Node, render on a server, and are as small as they say                 | A phone                                      |
| This documentation                       | `pnpm verify:snippets` | Every sample compiles, and every sample that is a test passes                                                              | That the sentences around them are true      |

The core has 3.8 KB, minified and compressed, or 4.8 KB with `follow`. `/node` has 1.4 KB, and React adds 0.7 KB.

## The list for real phones

[An app for this](https://github.com/priemskiyyy/dawn/tree/main/examples/expo) has buttons that break its next start, and [its README](https://github.com/priemskiyyy/dawn/blob/main/examples/expo/README.md#only-a-real-phone-shows-this) says what to press and what is right. Go through it before the first release, on an iPhone and on an Android phone, with release builds. Write down the date, the device, the version and what was seen, also when it was as expected.

On 28 December 2026 it ran on an iPhone 12 Pro with iOS 18.3 and on a Samsung Galaxy A14 with Android 15, with release builds:

| Chosen           | Seen on both                                               |
| ---------------- | ---------------------------------------------------------- |
| nothing          | The first screen, and a start of a few milliseconds        |
| disk is slow     | The first screen, and `session` took about 2,000 ms        |
| disk hangs       | After five seconds the screen that says so, with its words |
| disk fails twice | The screen that says so, and `Try again` opens the app     |
| flags hang       | The app without `flags`                                    |

One thing was wrong: after `Try again` with a disk that hangs, the screen was empty until the next failure. [Give `splash` on a phone too](./phones.md).

On 29 December 2026 the Galaxy went through the whole list again with 0.2.0, also with a release build:

| Chosen           | Seen on the Galaxy                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| nothing          | The first screen, after a start of 39 ms, and of 14 ms without Wi-Fi                                                         |
| disk is slow     | The first screen, and `session` took 2,008 ms                                                                                |
| disk hangs       | 6.2 seconds after the launch, the screen that says that `session` took longer than 5,000 ms, and after `Try again` once more |
| disk fails twice | `Try again` opened the app within 0.3 seconds                                                                                |
| flags hang       | The app, and it says "Without flags."                                                                                        |

- **An end by force:** Ada and her draft were there again after `am force-stop` and a new start.
- **Another person:** after a change to Bob, what belongs to Ada had ended, and her draft was gone.
- **Without Wi-Fi** the app opened and said that it was disconnected. It connected by itself when Wi-Fi was back.
- **Away for ten minutes:** it came back after 615 seconds in the same process, with Ada and the network still there. The journal says that somebody left and came back, and nothing started a second time. The screen was not locked and the phone was on its cable, so this says nothing about deep sleep, or about a process that Android has ended.

**Is there a white screen between the splash and the first screen?** Not on this Galaxy. Three cold starts out of another app were recorded with `screenrecord`, in 81, 88 and 81 frames, and read frame by frame. The splash fades straight into the finished first screen, and no frame in between is empty or white. On the iPhone there is a weaker look at it, below.

On 30 December 2026 the iPhone did the same with 0.2.0, as a release build. Every process was ended with `SIGKILL`:

| Chosen           | Seen on the iPhone                                                                                                |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| nothing          | The first screen, after a start of 4 ms                                                                           |
| disk is slow     | The first screen, and `session` took 2,009 ms                                                                     |
| disk hangs       | Within 5.6 seconds the screen that says that `session` took longer than 5,000 ms, and after `Try again` once more |
| disk fails twice | `Try again` opened the app within 0.5 seconds                                                                     |
| flags hang       | The app, and it says "Without flags."                                                                             |

- **An end by force:** Ada and her draft were there again after `SIGKILL` and a new start.
- **Another person:** after a change to Bob, what belongs to Ada had ended first, and her draft was gone.
- **Away for ten minutes:** it came back after 615 seconds in the same process, with Ada still there. The phone was on its cable.
- **The first screen:** two cold starts were recorded, with about 12 frames a second. The app grows out of its icon with the finished first screen in it, and no frame shows an empty or a white one. Something shorter than a tenth of a second would not be seen there.

**Not done yet:** the iPhone without a network, and either phone while it is locked.

## What we know, and leave

- **A part cannot be told to give up its start.** One that hangs goes on hanging. Dawn goes on without it, and [the app can stop it by itself](./parts.md#the-end).
- **Two copies of the same app do not know each other**, such as two tabs or a module that was loaded again.
- **A page from a server and the browser can disagree about what is optional**, see [React](./react.md#pages-from-a-server).
- **`attack` changes when things happen, and not what they answer.** A server that answers nonsense is a case for your own tests.
- **`attack` does not look inside of an account or of a Dawn in the list.** [Attack those alone](./accounts.md#test-it), too.
