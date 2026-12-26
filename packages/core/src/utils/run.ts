import type { RunOptions } from "src/types/RunOptions";
import { protect } from "src/utils/common/protect";
import { toText } from "src/utils/common/toText";
import type { Dawn } from "src/utils/Dawn";
import { describeAnswer } from "src/utils/internal/describeAnswer";
import { readDuration } from "src/utils/internal/readDuration";

const SIGNALS = ["SIGTERM", "SIGINT"];

/**
 * Starts a server, and ends it in order when somebody asks the process to stop. Then the process goes with 0 or with your `process.exitCode`, and with 1 when something did not start or did not end well. Resolves when the server is ready, and not when it was asked to stop before that.
 *
 * Asked twice, it goes at once.
 *
 * @example
 * ```ts
 * await run(app, { within: "25s" });
 * ```
 */
export const run = async (
  app: Dawn,
  { within = "25s", say = console.log }: RunOptions = {},
) => {
  // A time that is none has to show now, and not on the day somebody asks the server to stop.
  readDuration(within);

  let signals = 0;
  let ending: Promise<void> | null = null;

  const tell = (line: string) => {
    protect(() => say(line));
  };

  const end = async (why: string, code?: number) => {
    tell(`${why}, so it ends`);

    const problems = await app.dispose(within);

    for (const { part, error } of problems) {
      tell(`${part} did not end well: ${toText(error)}`);
    }

    // Read only now, because somebody can say it during the end, too.
    process.exit(problems.length > 0 ? 1 : (code ?? process.exitCode));
  };

  for (const signal of SIGNALS) {
    process.on(signal, () => {
      signals += 1;

      if (signals > 1) {
        tell(`${signal} while it ends, so it goes now`);
        process.exit(1);
      }

      // It did not start, and nobody asked before.
      if (ending !== null) {
        tell(`${signal}, and it ends already`);

        return;
      }

      ending = end(signal);
      ending.catch((error: unknown) => {
        tell(`it could not go: ${toText(error)}`);
      });
    });
  }

  const began = performance.now();
  const now = await app.start();

  for (const line of describeAnswer(now, {
    rows: app.explain(),
    length: performance.now() - began,
  })) {
    tell(line);
  }

  if (now.status === "failed") {
    ending = end("failed", 1);
  }

  await ending;
};
