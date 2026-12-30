---
title: React
description: "The provider, its three screens, two hooks, StrictMode, and pages from a server."
---

# React

`@priemskiyyy/dawn-react` has one component and two hooks. It needs React 19, and is the same for the web and for React Native.

## The provider

```tsx
// src/Root.tsx
import { DawnProvider } from "@priemskiyyy/dawn-react";
import { app } from "src/app";
import { Failed } from "src/Failed";
import { Notes } from "src/Notes";

export const Root = () => (
  <DawnProvider app={app} splash={<p>One moment</p>} failed={Failed}>
    <Notes />
  </DawnProvider>
);
```

| Prop       | Is there                                                                                                        |
| ---------- | --------------------------------------------------------------------------------------------------------------- |
| `splash`   | Until the app is ready. Give it [on a phone](./phones.md) too: the native one is gone when somebody tries again |
| `failed`   | When something needed did not start. It gets `problems` and `retry`. It has to be there                         |
| `children` | When the app is ready, and from then on. Something optional that fails later does not take them away            |

`failed` is a component, so it may use hooks. Write it outside of the component that shows the provider: one that is written in place is a new component with each render, and begins anew.

The provider starts the app if nobody did, and **it never ends it**. React unmounts for reasons of its own, and in StrictMode it does so for fun.

Better is to start it before React:

```tsx
// src/main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { app } from "src/app";
import { Root } from "src/Root";

app.start();

createRoot(document.body).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
```

Whatever needs no waiting is up before React draws anything, and then there is no splash at all, not even for a moment.

## Providers

`provide` puts the provider of a part around the app:

```tsx
// src/app.tsx
import { Dawn } from "@priemskiyyy/dawn";
import { createTheme, createWords } from "src/libraries";
import { ThemeContext, WordsContext } from "src/contexts";

export const app = new Dawn({
  parts: {
    theme: {
      part: createTheme(),
      provide: (children, theme) => (
        <ThemeContext value={theme}>{children}</ThemeContext>
      ),
    },
    words: {
      part: createWords(),
      needs: ["theme"],
      provide: (children, words) => (
        <WordsContext value={words}>{children}</WordsContext>
      ),
    },
    offers: { part: { start: () => fetch("/offers") }, optional: "500ms" },
  },
});

declare module "@priemskiyyy/dawn-react" {
  interface Register {
    app: typeof app;
  }
}
```

- **The first in the list is the outermost,** and what is needed is always further outside. So the list replaces the staircase of providers.
- **All of them are there from the beginning,** also around the splash and around `failed`. The screen that says "offline" needs words and a theme.
- So a provider has to work before its part is up. Those of most libraries do. Two of them [start their library by themselves](./libraries.md#a-provider-that-starts-its-library), which is Dawn's to do here.
- The second argument is the part itself. In a test it is [the stand-in](./testing.md#stand-ins).
- **So a screen gets a library from its provider,** and not from a module. Then it has the one of this app, also in a test that makes everything anew.
- A line without a `part` is only a provider: `safeArea: { provide: (children) => … }`.

`Register` tells the hooks the names of your parts. It has to be an `interface`, because a `type` cannot be added to.

## The hooks

```tsx
// src/Notes.tsx
import { useDawn, useDawnStatus } from "@priemskiyyy/dawn-react";

export const Notes = () => {
  const { start } = useDawn();
  const now = useDawnStatus();
  const isWithoutOffers =
    now.status === "ready" && now.without.includes("offers");

  if (!isWithoutOffers) {
    return <p>Your notes and our offers</p>;
  }

  return (
    <>
      <p>Your notes. The offers are not here at the moment.</p>
      <button onClick={start}>Try again</button>
    </>
  );
};
```

`useDawnStatus` is for a line such as this one, and it renders when the status changes. `useDawn` is the app itself, and never renders because of a change. A name that is not in the list does not compile.

## Pages from a server

Start it before you write the page, and before you wake it up in the browser:

```tsx
// src/server.tsx
import { renderToString } from "react-dom/server";
import { app } from "src/app";
import { Root } from "src/Root";

await app.start();

export const page = renderToString(<Root />);
```

```tsx
// src/browser.tsx
import { hydrateRoot } from "react-dom/client";
import { app } from "src/app";
import { Root } from "src/Root";

await app.start();

hydrateRoot(document.body, <Root />);
```

- **What belongs to one person belongs in no app that everybody shares.** Make a new one for each request with your `createApp`, and `dispose` it after the answer.
- When the server has something optional and the browser does not, or the other way round, a page with `useDawnStatus` is not the same in both, and React says so. Show such a line only after the first render.

## Another app

In a test, give the provider the same app with stand-ins:

```tsx
import { DawnProvider } from "@priemskiyyy/dawn-react";
import { app } from "src/app";
import { Failed } from "src/Failed";
import { Notes } from "src/Notes";

const test = app.with({ offers: { start: async () => new Response("[]") } });

export const Root = () => (
  <DawnProvider app={test} failed={Failed}>
    <Notes />
  </DawnProvider>
);
```

**Make it outside of the component.** With another app everything in the provider begins anew, and nobody ends the last one. When a provider that stays gets another app while the last one still runs, it says so in the console. If you mean it, call `dispose` of the last one first.

Once there is a `Register`, `app` takes your app and its stand-ins, and no small Dawn that a test makes up. That is what `with` is for.

<details>
<summary>The files that stand for your own app</summary>

```tsx
// src/Failed.tsx
import type { FailedProps } from "@priemskiyyy/dawn-react";
import { use } from "react";
import { WordsContext } from "src/contexts";

export const Failed = ({ problems, retry }: FailedProps) => {
  const { say } = use(WordsContext);

  return (
    <main>
      <p>{say("broken")}</p>
      <ul>
        {problems.map(({ part }) => (
          <li key={part}>{part}</li>
        ))}
      </ul>
      <button onClick={retry}>{say("again")}</button>
    </main>
  );
};
```

```ts
// src/contexts.ts
import { createContext } from "react";

export const ThemeContext = createContext({ accent: "" });
export const WordsContext = createContext({ say: (key: string) => key });
```

```ts
// src/libraries.ts
export const createTheme = () => ({ accent: "orange" });

export const createWords = () => ({
  start: async () => {},
  say: (key: string) => key,
});
```

</details>
