import { createContext, use } from "react";

type Words = { say: (text: string) => string };

export const WordsContext = createContext<Words | undefined>(undefined);

export const useWords = () => {
  const words = use(WordsContext);

  if (words === undefined) {
    throw new Error("useWords was called outside the provider of the words.");
  }

  return words;
};
