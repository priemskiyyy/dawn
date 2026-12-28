# The app for a real phone

An app with everything a real one starts: reports, the disk, a session, flags, the network, the app going to the background, and what belongs to an account. The parts are Anchor, Flare, Prism, Pulse, Reach and Silo, as they are on npm. It has buttons that break the next start, so that you can see what somebody sees then.

It ran on an iPhone 12 Pro and a Samsung Galaxy A14: [what was seen](../../docs/verification.md#the-list-for-real-phones). What runs without a phone:

| Check              | What it says                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `pnpm test:native` | The app works with React Native in Jest. The splash, the disk and the network are stand-ins there                  |
| `pnpm test:metro`  | Metro bundles it for iOS and for Android, and Hermes compiles both                                                 |
| `pnpm test:hermes` | Dawn runs in Hermes, the engine of React Native, and says the same as Node. You build Hermes first, see the script |

```sh
pnpm install
pnpm build
pnpm --filter example-expo android
pnpm --filter example-expo ios
```

Expo makes the `android/` and `ios/` projects by itself, and Git ignores them.

## Only a real phone shows this

Use a release build (`--variant release` on Android, `--configuration Release` on iOS), because a development build shows its own screens first. Choose a button below `What goes wrong next time`, close the app, and open it from the home screen.

| Choose           | Right is                                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| nothing          | The dark splash turns into the first screen. **There is no white screen in between,** also with the slowest phone you have |
| disk is slow     | The same, two seconds later                                                                                                |
| disk hangs       | The splash is there for five seconds, and then the screen that says so. It is never there for ever                         |
| disk fails twice | The screen that says so. `Try again` opens the app, and the splash does not come back                                      |
| flags hang       | The splash is there for one second, and then the app says that it is without `flags`                                       |

Then these, with `nothing` chosen:

1. Sign in as Ada, write a draft, and swipe the app away. Open it: Ada and the draft are still there, because the end of an app is no sign out.
2. Sign in as Bob. `What happened` says that what belongs to Ada ended first, and then that Bob came. The draft is gone.
3. Leave the app for ten minutes and come back. The journal says so, and nothing started a second time.
4. Turn on flight mode and open the app. It opens as quickly as before, and says that the network is `disconnected`.
5. Look at `The start`. The bars say how long each part took on this phone. The disk and the session should be a few milliseconds.

Write down the phone, its version, and what `The start` says.

## What is where

| File                             | Shows                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| `index.tsx`                      | The splash stays, the app starts, and then React comes                                   |
| `src/createApp.tsx`              | The one list                                                                             |
| `src/components/FirstScreen.tsx` | Where the splash goes away. It is around the app and also around the screen for failures |
| `src/startSession.ts`            | A session that nobody can read is a failure here                                         |
| `src/createAccount.ts`           | `undefined` for "nobody knows yet", and `null` for "nobody is signed in"                 |
| `src/utils/createTrial.ts`       | Breaks the phone. Your app has nothing like it                                           |
