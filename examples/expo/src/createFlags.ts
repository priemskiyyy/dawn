import { flag, Prism } from "@priemskiyyy/prism";
import { memory } from "@priemskiyyy/prism-memory";
import { z } from "zod";

/** What is switched on. An app of yours asks a server. */
export const createFlags = () =>
  new Prism({
    adapter: memory<{ platform: string }>({
      values: ({ platform }) => ({ greeting: `Good morning, ${platform}` }),
    }),
    flags: { greeting: flag(z.string(), { fallback: "Good morning" }) },
  });
