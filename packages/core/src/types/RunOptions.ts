import type { Duration } from "src/types/Duration";

/**
 * What `run` takes beside the app.
 *
 * @example
 * ```ts
 * const options: RunOptions = { within: "25s", say: (line) => logger.info(line) };
 * ```
 */
export type RunOptions = {
  /** How long the end may take. Stay below the time after which your platform kills the process, which is 30 seconds in Kubernetes and 10 in Docker. 25 seconds, if nobody says otherwise. */
  within?: Duration;
  /** Where its few lines go. The console, if nobody says otherwise. */
  say?: (line: string) => void;
};
