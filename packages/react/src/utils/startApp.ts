import type { Dawn } from "@priemskiyyy/dawn";

const ignore = () => {};

/** Nobody waits for the answer. It never rejects, and the provider hears of everything by itself. */
export const startApp = (app: Pick<Dawn, "start">) => {
  app.start().then(ignore, ignore);
};
