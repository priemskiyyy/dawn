import type { Status } from "src/types/Status";
import { isSameStatus } from "src/utils/internal/isSameStatus";
import { expect, test } from "vitest";

const problem = { part: "db", error: new Error("down") };

const all: Status[] = [
  { status: "idle" },
  { status: "ended" },
  { status: "ready", without: [] },
  { status: "ready", without: ["db"] },
  { status: "ready", without: ["web"] },
  { status: "ready", without: ["db", "web"] },
  { status: "starting", waiting: ["db"] },
  { status: "failed", problems: [problem] },
  // The next try failed in the same way, and that is news.
  { status: "failed", problems: [{ ...problem }] },
];

test("two are the same only when all that they say is", () => {
  for (const [index, one] of all.entries()) {
    expect(all.map((other) => isSameStatus({ ...one }, other))).toEqual(
      all.map((_, place) => place === index),
    );
  }
});
