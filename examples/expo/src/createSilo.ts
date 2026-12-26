import { Silo, value } from "@priemskiyyy/silo";
import { asyncStorage } from "@priemskiyyy/silo-async-storage";
import type { Storage } from "src/types/Storage";
import { z } from "zod";

/** What stays on the phone. */
export const createSilo = (storage: Storage) =>
  new Silo({
    storages: {
      default: {
        adapters: [asyncStorage({ storage })],
        schema: {
          user: value({
            schema: z.object({ id: z.string(), name: z.string() }),
          }),
          draft: value({ schema: z.string(), fallback: "" }),
        },
      },
    },
  });
