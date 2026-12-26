import { createStore } from "src/testing/createStore.fixture";
import { Dawn } from "src/utils/Dawn";

/** Everything that is needed is written down. */
export const createGoodApp = () => {
  const silo = createStore();

  return new Dawn({
    parts: {
      silo: { part: silo },
      session: {
        part: { start: silo.read, dispose: silo.read },
        needs: ["silo"],
      },
      flags: { part: { start: () => Promise.resolve() }, optional: "1s" },
      theme: { provide: (children) => children },
    },
  });
};
