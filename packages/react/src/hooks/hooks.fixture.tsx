import { Dawn, type Problem } from "@priemskiyyy/dawn";
import { createMockPart, createTestClock } from "@priemskiyyy/dawn/testing";
import { createContext, use, useState } from "react";
import type { PropsWithChildren } from "react";
import { DawnProvider } from "src/context/DawnProvider";
import { useDawnStatus } from "src/hooks/useDawnStatus";
import type { FailedProps } from "src/types/FailedProps";

type Words = { say: (text: string) => string };

const WordsContext = createContext<Words | undefined>(undefined);

const useWords = () => {
  const words = use(WordsContext);

  if (words === undefined) {
    throw new Error("useWords was called outside its provider.");
  }

  return words;
};

/**
 * The app that these tests and contracts register: words for every screen, content that has to be there, and flags that do not. Each test decides when they come.
 */
export const createShop = () => {
  const { clock, pass } = createTestClock();
  const content = createMockPart();
  const flags = createMockPart();
  const reported: Problem[] = [];
  const renders = { splash: 0, home: 0, words: 0 };
  /** How often the provider began from nothing. */
  const born: number[] = [];

  const WordsProvider = ({
    value,
    children,
  }: PropsWithChildren<{ value: Words }>) => {
    renders.words += 1;

    const [number] = useState(() => {
      born.push(born.length);

      return born.length;
    });

    return (
      <WordsContext value={value}>
        <div data-number={number}>{children}</div>
      </WordsContext>
    );
  };

  const app = new Dawn({
    clock,
    parts: {
      words: {
        part: { say: (text: string) => text.toUpperCase() },
        provide: (children, words) => (
          <WordsProvider value={words}>{children}</WordsProvider>
        ),
      },
      content: { part: content, within: "5s" },
      flags: { part: flags, optional: "1s" },
    },
    onError: ({ part, error }) => {
      reported.push({ part, error });
    },
  });

  const Splash = () => {
    const { say } = useWords();

    renders.splash += 1;

    return <p>{say("splash")}</p>;
  };

  const Home = () => {
    const { say } = useWords();

    renders.home += 1;

    return <p>{say("home")}</p>;
  };

  const Missing = () => {
    const now = useDawnStatus();

    if (now.status !== "ready") {
      return <i>{now.status}</i>;
    }

    return <i>without {now.without.join() || "nothing"}</i>;
  };

  // It has a hook and a state, as every real one has sooner or later.
  const Failed = ({ problems, retry }: FailedProps) => {
    const { say } = useWords();
    const [tries, setTries] = useState(0);

    return (
      <button
        onClick={() => {
          setTries(tries + 1);
          retry();
        }}
      >
        {say(`no ${problems.map(({ part }) => part).join(" and ")}`)}
      </button>
    );
  };

  const Shop = ({ shown = app }: { shown?: typeof app }) => (
    <DawnProvider app={shown} splash={<Splash />} failed={Failed}>
      <Home />
      <Missing />
    </DawnProvider>
  );

  return { app, content, flags, pass, reported, renders, born, Shop };
};
