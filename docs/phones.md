---
title: Phones
description: "React Native and Expo: the native splash, Fast Refresh, and an app that comes back."
---

# Phones

> Dawn runs on the renderer of React Native, in Metro and in Hermes. [An example app](https://github.com/priemskiyyy/dawn/tree/main/examples/expo) ran on an iPhone 12 Pro and a Samsung Galaxy A14: [what was seen](./verification.md#the-list-for-real-phones).

It is the same package as on the web. Only the splash is different, because the system shows one already.

## The native splash

It has to stay until your first screen is there. Take it away too early, and the screen is white for a moment. Take it away only when the app is ready, and a failure is a splash for ever.

So keep it, start the app, and let the first thing that somebody can see take it away:

```tsx
// src/index.tsx
import { registerRootComponent } from "expo";
import * as SplashScreen from "expo-splash-screen";
import { app } from "src/app";
import { Root } from "src/Root";

SplashScreen.preventAutoHideAsync();
app.start();
registerRootComponent(Root);
```

```tsx
// src/FirstScreen.tsx
import * as SplashScreen from "expo-splash-screen";
import type { PropsWithChildren } from "react";
import { View } from "react-native";

/** After `app.start()` would be too early: React has drawn nothing by then. */
const hideSplash = () => {
  SplashScreen.hide();
};

export const FirstScreen = ({ children }: PropsWithChildren) => (
  <View style={{ flex: 1 }} onLayout={hideSplash}>
    {children}
  </View>
);
```

```tsx
// src/Root.tsx
import type { FailedProps } from "@priemskiyyy/dawn-react";
import { DawnProvider } from "@priemskiyyy/dawn-react";
import { Button, Text } from "react-native";
import { app } from "src/app";
import { FirstScreen } from "src/FirstScreen";

const Failed = ({ retry }: FailedProps) => (
  <FirstScreen>
    <Button title="Try again" onPress={retry} />
  </FirstScreen>
);

export const Root = () => (
  <DawnProvider app={app} splash={<Text>One moment</Text>} failed={Failed}>
    <FirstScreen>
      <Text>Your notes</Text>
    </FirstScreen>
  </DawnProvider>
);
```

- **`FirstScreen` is around both,** the app and what failed.
- **`splash` is for the second try.** At the start the native one covers it. After a failure the native one is gone, and without a `splash` somebody who presses "Try again" looks at an empty screen until it works or fails.
- `within` of ten seconds is long for somebody with a phone in their hand. Write a shorter one for whatever reads only the disk.

## An app that comes back

A phone keeps your app for days without starting it again, and then it ends it without a word. So nothing here waits for `dispose`, and a retry when the network is back is worth its one line. With [Reach](https://github.com/priemskiyyy/reach) or `expo-network`, call `app.start()` when there is a connection again. It starts only what is not up.

What has to happen each time somebody opens the app is no part. [Pulse](https://github.com/priemskiyyy/pulse) says when that is.

## Fast Refresh

A module that is loaded again makes a new app, and the old one goes on: two listeners, two connections. End it yourself in development, or keep the app in a file that you do not edit all the time. That is why it has a file of its own here.

<details>
<summary>The file that stands for your own app</summary>

```ts
// src/app.ts
import { Dawn } from "@priemskiyyy/dawn";

export const app = new Dawn({
  parts: { disk: { part: { start: async () => {} }, within: "5s" } },
});
```

</details>
