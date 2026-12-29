import { Chime } from "@priemskiyyy/chime";
import { createMockAdapter as createNotifications } from "@priemskiyyy/chime/mock";
import { Dawn } from "@priemskiyyy/dawn";
import { Gloss } from "@priemskiyyy/gloss";
import { createMockAdapter as createWords } from "@priemskiyyy/gloss/mock";
import type { orThrow } from "src/orThrow";

/** Chime without its phone and Gloss without its words. Both answer that they failed, and never reject. */
export const createBrokenApp = (listen: typeof orThrow) => {
  const notifications = createNotifications();

  notifications.controls.ready = () => Promise.reject(new Error("no phone"));

  const chime = new Chime({ adapter: notifications.adapter, schema: {} });

  const gloss = new Gloss({
    source: "en",
    adapter: createWords().adapter,
    languages: { uk: () => Promise.reject(new Error("no words")) },
    detect: () => ["uk"],
  });

  return new Dawn({
    parts: {
      chime: {
        part: { start: async () => listen(await chime.start()) },
        optional: "5s",
      },
      gloss: {
        part: { start: async () => listen(await gloss.start()) },
        optional: "5s",
      },
    },
  });
};
