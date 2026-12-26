import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { installConsumer } from "./installConsumer.mjs";
import { hasSibling, packSibling } from "./packSibling.mjs";

// The libraries of the same family that are not on npm yet, as parts of one app. Those that are on npm are in tests/family.

const names = ["chime", "gloss", "iris", "perk", "shift", "tact"];
const missing = names.filter((name) => !hasSibling(name));

if (missing.length > 0) {
  console.error(
    `NOT RUN: ${missing.join(", ")} not beside this checkout, and not on npm yet. DAWN_SIBLINGS says in which folder they are.`,
  );
  process.exit(1);
}

const consumer = mkdtempSync(path.join(tmpdir(), "dawn-siblings-"));

try {
  installConsumer({
    consumer,
    name: "siblings",
    tarballs: names.flatMap((name) =>
      packSibling(name).filter((file) =>
        new RegExp(String.raw`priemskiyyy-${name}-\d`).test(
          path.basename(file),
        ),
      ),
    ),
  });

  const said = execFileSync(process.execPath, ["out/app.js"], {
    cwd: consumer,
    encoding: "utf8",
    timeout: 120_000,
  });

  assert.deepEqual(JSON.parse(said), {
    answer: { status: "ready", without: [] },
    unended: [],
    // Chime and Gloss answer that they failed, and never reject. Once this is another answer, docs/libraries.md can say less.
    unheard: { status: "ready", without: [] },
    heard: { status: "ready", without: ["chime", "gloss"] },
    attack: [],
    stress: [],
  });
  console.log(
    "Chime, Gloss, Iris, Perk, Shift and Tact are parts of one app, and attack and stress find nothing.",
  );
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
