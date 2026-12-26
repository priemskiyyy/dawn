# @priemskiyyy/dawn-react

React for [Dawn](https://github.com/priemskiyyy/dawn): the splash, what failed, or your app, with the provider of every part around whichever it is. For the web and for React Native. It needs React 19.

> Not published yet, and not seen on a real phone. [What was checked](https://github.com/priemskiyyy/dawn/blob/main/docs/verification.md).

```tsx
import { Dawn } from "@priemskiyyy/dawn";
import type { FailedProps } from "@priemskiyyy/dawn-react";
import { DawnProvider, useDawnStatus } from "@priemskiyyy/dawn-react";
import { createRoot } from "react-dom/client";

const app = new Dawn({
  parts: {
    notes: { part: { start: () => fetch("/notes") }, within: "5s" },
    offers: { part: { start: () => fetch("/offers") }, optional: "500ms" },
  },
});

declare module "@priemskiyyy/dawn-react" {
  interface Register {
    app: typeof app;
  }
}

const Failed = ({ problems, retry }: FailedProps) => (
  <button onClick={retry}>
    Without {problems.map(({ part }) => part).join(", ")} there is nothing to
    show. Try again
  </button>
);

const Notes = () => {
  const now = useDawnStatus();
  const isPlain = now.status === "ready" && now.without.includes("offers");

  return <p>{isPlain ? "Your notes" : "Your notes, and our offers"}</p>;
};

// Before React, so that whatever is quick needs no splash.
app.start();

createRoot(document.body).render(
  <DawnProvider app={app} splash={<p>One moment</p>} failed={Failed}>
    <Notes />
  </DawnProvider>,
);
```

- `provide` in the list puts the provider of a part around all of this, also around `Failed`.
- `failed` has to be there, or it does not compile. Without it, nobody would ever leave the splash.
- The provider never ends the app, because React unmounts for reasons of its own.
- `useDawn()` is the app, such as for a button that starts again what is missing.

[React](https://github.com/priemskiyyy/dawn/blob/main/docs/react.md), with pages from a server, and [phones](https://github.com/priemskiyyy/dawn/blob/main/docs/phones.md), with the native splash.
