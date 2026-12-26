import { createStore } from "src/testing/createStore.fixture";
import { Dawn } from "src/utils/Dawn";

/** Breaks only when it ends before it was up: `jobs` reads the store at the end, and nobody wrote that down. */
export const createHastyApp = () => {
  const silo = createStore();

  return new Dawn({
    parts: {
      jobs: { part: { dispose: silo.read } },
      silo: { part: { start: silo.start } },
    },
  });
};
