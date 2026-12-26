import path from "node:path";
import type { Writable } from "node:stream";
import { pathToFileURL } from "node:url";
import type { Io } from "src/types/Io";
import { explainJsx } from "src/utils/explainJsx";

/** The two places to write to, and the modules as they are seen from this folder. */
export const createIo = (
  folder: string,
  { stdout, stderr }: { stdout: Writable; stderr: Writable },
): Io => ({
  out: (text) => {
    stdout.write(`${text}\n`);
  },
  err: (text) => {
    stderr.write(`${text}\n`);
  },
  failed: [],
  load: async (file) => {
    try {
      const loaded: unknown = await import(
        pathToFileURL(path.resolve(folder, file)).href
      );

      return loaded;
    } catch (error) {
      throw explainJsx(error, folder);
    }
  },
});
