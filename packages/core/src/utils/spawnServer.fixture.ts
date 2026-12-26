import { spawn } from "node:child_process";
import { once } from "node:events";
import { onTestFinished, vi } from "vitest";

/** A real process, which gets real signals. */
export const spawnServer = (file: string, args: string[]) => {
  const child = spawn(process.execPath, [file, ...args], {
    stdio: ["ignore", "pipe", "pipe"],
  });

  const said = { text: "" };

  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8").on("data", (text: string) => {
      said.text += text;
    });
  }

  // Everything it said is there only when its streams are closed too.
  const gone = once(child, "close").then(([code]: unknown[]) => code);

  onTestFinished(() => {
    child.kill("SIGKILL");
  });

  return {
    gone,
    kill: (signal: "SIGTERM" | "SIGINT") => {
      child.kill(signal);
    },
    lines: () => said.text.trim().split("\n"),
    says: (words: string) =>
      vi.waitUntil(() => said.text.includes(words), {
        timeout: 10_000,
        interval: 5,
      }),
  };
};
