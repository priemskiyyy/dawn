import type { Dawn } from "src/utils/Dawn";

/** Who the app was waiting for. */
export const namesBlocking = (app: Pick<Dawn, "explain">) =>
  app.explain().flatMap(({ part, isBlocking }) => {
    if (!isBlocking) {
      return [];
    }

    return [part];
  });
