import { Dawn, follow } from "@priemskiyyy/dawn";
import { ThemeProvider } from "src/ThemeProvider";
import { WordsContext } from "src/WordsContext";
import { world } from "src/world";

const wait = (length: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, length);
  });

/** Nobody is signed in when the name is empty, and nobody knows yet when it is a question mark. */
const readUser = (user: string) => {
  if (user === "?") {
    return undefined;
  }

  return user || null;
};

const account = follow({
  source: { get: () => world.user, subscribe: world.subscribe },
  id: readUser,
  each: (user) => ({
    start: () => {
      world.said.push(`${user} in`);
    },
    dispose: () => {
      world.said.push(`${user} out`);
    },
  }),
  left: (user) => {
    world.said.push(`${user} left`);
  },
});

const startContent = async () => {
  world.starts.content += 1;
  await wait(40);

  if (world.content === "gone") {
    throw new Error("The content is gone.");
  }

  if (world.content === "hangs") {
    await new Promise(() => {});
  }
};

const startOffers = async () => {
  world.starts.offers += 1;

  const answer = await fetch("/offers.json");

  if (!answer.ok) {
    throw new Error(`The offers answered ${answer.status}.`);
  }
};

/** The app of these stories, with real time and a real network. */
export const app = new Dawn({
  parts: {
    theme: { provide: (children) => <ThemeProvider>{children}</ThemeProvider> },
    words: {
      part: { say: (text: string) => text.toUpperCase() },
      provide: (children, words) => (
        <WordsContext value={words}>{children}</WordsContext>
      ),
    },
    content: {
      part: { start: startContent },
      needs: ["words"],
      within: "300ms",
    },
    offers: { part: { start: startOffers }, optional: "0s" },
    account: { part: account, needs: ["content"], optional: "1s" },
  },
});

/** The same without waiting for anything: what a page of a server and one that started early have. */
export const quickApp = app.with({
  content: {
    start: async () => {
      world.starts.content += 1;
    },
  },
  offers: {
    start: async () => {
      world.starts.offers += 1;
    },
  },
});

declare module "@priemskiyyy/dawn-react" {
  interface Register {
    app: typeof app;
  }
}
