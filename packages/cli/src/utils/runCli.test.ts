import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { Dawn } from "@priemskiyyy/dawn";
import { CommandError } from "src/utils/CommandError";
import { createIo } from "src/utils/createIo";
import { runCli } from "src/utils/runCli";
import { afterEach, describe, expect, test } from "vitest";

const failed: unknown[] = [];

afterEach(() => {
  failed.length = 0;
});

const createShop = () =>
  new Dawn({
    parts: {
      silo: { part: { start: () => Promise.resolve() } },
      session: { part: { start: () => Promise.resolve() }, needs: ["silo"] },
      flags: {
        part: { start: () => Promise.reject(new Error("offline")) },
        needs: ["silo"],
        optional: "0ms",
      },
    },
  });

/** Somebody reads the disk, and never said so. */
const createHastyShop = () => {
  let isOpen = false;

  return new Dawn({
    parts: {
      silo: {
        part: {
          start: async () => {
            await Promise.resolve();
            isOpen = true;
          },
        },
      },
      session: {
        part: {
          start: async () => {
            await Promise.resolve();
            await Promise.resolve();

            if (!isOpen) {
              throw new Error("the disk\nis closed");
            }
          },
        },
      },
    },
  });
};

const createStubbornShop = () =>
  new Dawn({
    parts: {
      silo: {
        part: {
          start: () => Promise.reject(new Error("no disk")),
        },
      },
      jobs: {
        part: {
          dispose: () => {
            failed.push(new Error("a job was lost"));

            throw new Error("still busy");
          },
        },
      },
    },
  });

/** Its flags come when the app is ready already, or never. */
const createLateShop = (start: () => Promise<unknown>) => () =>
  new Dawn({ parts: { flags: { part: { start }, optional: "0ms" } } });

const files: { [file: string]: unknown } = {
  "shop.ts": { default: createShop },
  "named.ts": { createApp: createShop },
  // The app itself is the default here, and a new one is what it takes.
  "both.ts": { default: createShop(), createApp: createShop },
  // `exports.createApp = …`, as Node hands it over.
  "common.cjs": { default: { createApp: createShop } },
  "hasty.ts": { default: createHastyShop },
  "stubborn.ts": { default: createStubbornShop },
  "late.ts": {
    default: createLateShop(
      () =>
        new Promise((resolve) => {
          setTimeout(resolve, 30);
        }),
    ),
  },
  "never.ts": { default: createLateShop(() => new Promise(() => {})) },
  "app.ts": { default: createShop() },
  "other.ts": { default: () => ({ explain: "nothing" }) },
  "empty.ts": {},
  "text.ts": "nothing",
  "circle.ts": {
    default: () =>
      new Dawn({
        parts: { silo: { needs: ["page"] }, page: { needs: ["silo"] } },
      }),
  },
};

const run = async (line: string) => {
  const out: string[] = [];
  const err: string[] = [];

  const code = await runCli(
    line.split(" ").filter((word) => word !== ""),
    {
      out: (text) => {
        out.push(text);
      },
      err: (text) => {
        err.push(text);
      },
      failed,
      load: async (file) => {
        if (file === "Root.tsx") {
          throw new CommandError("Root.tsx is for JSX.");
        }

        if (!Object.hasOwn(files, file)) {
          throw new Error(`Cannot find module '${file}'`);
        }

        return files[file];
      },
    },
  );

  return { code, out: out.join("\n"), err: err.join("\n") };
};

describe("dawn graph", () => {
  const PICTURE = `flowchart LR
  p0["silo"]
  p1["session"]
  p2(["flags"])
  p0 --> p1
  p0 -.-> p2`;

  test("draws who waits for whom, and starts nothing", async () => {
    expect(await run("graph shop.ts")).toEqual({
      code: 0,
      out: PICTURE,
      err: "",
    });
  });

  test.each(["named.ts", "both.ts", "common.cjs"])(
    "finds what makes the app also by its name, in %s",
    async (file) => {
      expect((await run(`graph ${file}`)).out).toBe(PICTURE);
    },
  );

  test("takes any name for what it is", async () => {
    files["odd.ts"] = {
      default: () =>
        new Dawn({ parts: { end: {}, 'the "#1"': { needs: ["end"] } } }),
    };

    expect((await run("graph odd.ts")).out).toBe(`flowchart LR
  p0["end"]
  p1["the #quot;#35;1#quot;"]
  p0 --> p1`);
  });

  test("is data for a program", async () => {
    const { out } = await run("graph shop.ts --json");

    expect(JSON.parse(out)).toMatchObject([
      { part: "silo", needs: [], isOptional: false, status: "waits" },
      { part: "session", needs: ["silo"] },
      { part: "flags", isOptional: true },
    ]);
  });
});

describe("dawn attack", () => {
  test("has nothing to say about a good app", async () => {
    files["good.ts"] = {
      default: () => new Dawn({ parts: { silo: { part: {} } } }),
    };

    expect(await run("attack good.ts --slow 5")).toEqual({
      code: 0,
      out: "1 part, with one thing wrong at a time.\n\nNo problem was found.",
      err: "",
    });
  });

  test("says what broke, and ends with 1", async () => {
    expect(await run("attack hasty.ts --slow 5")).toEqual({
      code: 1,
      out: `2 parts, with one thing wrong at a time.

1 problem:

  "session" breaks when "silo" is slow. Does it need "silo"?`,
      err: "",
    });
  });

  test("takes the patience of the command line", async () => {
    const { out } = await run("attack never.ts --slow 5 --patience 20");

    expect(out).toContain(
      '"flags" did not end, because its start is not over.',
    );
  });
});

describe("dawn stress", () => {
  test("says how often, and with which seed", async () => {
    const { code, out } = await run(
      "stress hasty.ts --runs 12 --seed 7 --slow 5",
    );

    expect(code).toBe(1);
    expect(out).toContain(
      "2 parts and 12 starts, with several things wrong at once and the seed 7.",
    );
    expect(out).toContain(
      '"session" breaks when "silo" is slow: Error: the disk\n  is closed (seed 7)',
    );
  });

  test("takes any seed that $RANDOM gives, and 0 is one", async () => {
    expect((await run("stress shop.ts --runs 1 --seed 0")).out).toContain(
      "the seed 0.",
    );
  });

  test("is data for a program", async () => {
    const { code, out } = await run(
      "stress shop.ts --runs 3 --seed 7 --slow 5 --json",
    );

    expect(code).toBe(1);
    expect(JSON.parse(out)).toMatchObject({ parts: 3, runs: 3, seed: 7 });
  });
});

describe("dawn time", () => {
  test("draws where the time went, also of what came late", async () => {
    const { code, out } = await run("time late.ts");

    expect(code).toBe(0);
    expect(out).toMatch(
      /^It is ready after \d+ ms\.\n{2}flags +░+ \d+ ms\n{2}No problem was found\.$/,
    );
  });

  test("does not wait for ever", async () => {
    const { code, out } = await run("time never.ts --patience 20");

    expect(code).toBe(1);
    expect(out).toContain("still starting");
    expect(out).toContain(
      '"flags" does not end: Dawn: "flags" did not end, because its start is not over.',
    );
  });

  test("does not wait for what cannot start any more", async () => {
    files["blocked.ts"] = {
      default: () =>
        new Dawn({
          parts: {
            db: { part: { start: () => Promise.reject(new Error("no db")) } },
            http: { needs: ["db"] },
          },
        }),
    };

    // Whoever waits here waits longer than this test may take.
    const { out } = await run("time blocked.ts --patience 1000000");

    expect(out).toContain('"db" does not start: no db');
  });

  test("says what does not start, what does not end, and what nobody waited for", async () => {
    const { code, out } = await run("time stubborn.ts");

    expect(code).toBe(1);
    expect(out).toMatch(/^It is failed after \d+ ms\./);
    expect(out).toContain(`3 problems:

  "silo" does not start: no disk
  "jobs" does not end: still busy
  Nobody waited for it: a job was lost`);
  });

  test("hears of a forgotten promise also when the app is quicker than Node", async () => {
    files["quick.ts"] = {
      default: () => {
        setImmediate(() => failed.push(new Error("nobody awaits")));

        return new Dawn({ parts: {} });
      },
    };

    const { code, out } = await run("time quick.ts");

    expect(code).toBe(1);
    expect(out).toContain("  Nobody waited for it: nobody awaits");
  });

  test("is data for a program", async () => {
    const { out } = await run("time shop.ts --json");

    expect(JSON.parse(out)).toMatchObject({
      status: "ready",
      parts: [
        { part: "silo", status: "up" },
        { part: "session", status: "up" },
        { part: "flags", status: "failed" },
      ],
      problems: [],
    });
  });
});

describe("what it cannot do", () => {
  test.each([
    ["", "What should it do?"],
    ["start shop.ts", 'There is no command "start".'],
    ["toString shop.ts", 'There is no command "toString".'],
    ["attack", "Which file?"],
    ["attack shop.ts late.ts", "One file at a time."],
    ["attack shop.ts --runs 5", "--runs means nothing to attack."],
    ["graph shop.ts --slow 5", "--slow means nothing to graph."],
    [
      "stress shop.ts --runs 0",
      '--runs is a whole number from 1 on, and not "0".',
    ],
    [
      "stress shop.ts --seed x1",
      '--seed is a whole number from 0 on, and not "x1".',
    ],
    ["stress shop.ts --fast", "Unknown option '--fast'"],
  ])("%j ends with 2 and how it goes", async (line, problem) => {
    const { code, out, err } = await run(line);

    expect({ code, out }).toEqual({ code: 2, out: "" });
    expect(err).toContain(problem);
    expect(err).toContain("Usage: dawn <command> <file>");
  });

  test.each([
    ["empty.ts", "empty.ts exports nothing that makes an app. It needs"],
    ["text.ts", "text.ts exports nothing that makes an app. It needs"],
    ["app.ts", "app.ts exports nothing that makes an app. It needs"],
    ["other.ts", "What other.ts exports makes no Dawn. It needs"],
  ])("%s has no app, and hears how to export one", async (file, problem) => {
    const { code, out, err } = await run(`attack ${file}`);

    expect({ code, out }).toEqual({ code: 2, out: "" });
    expect(err).toContain(problem);
    expect(err).toContain("export const createApp = () => new Dawn(");
    expect(err).not.toContain("    at ");
  });

  test("a list with a mistake is told with the place where it is", async () => {
    const { code, err } = await run("graph circle.ts");

    expect(code).toBe(2);
    expect(err).toContain("Dawn: ");
    expect(err).toContain("runCli.test.ts");
  });

  test("a file that Node cannot read is told in one sentence", async () => {
    expect((await run("graph Root.tsx")).err).toBe("Root.tsx is for JSX.");
  });

  test("a file that does not load is told with its reason", async () => {
    const { code, err } = await run("graph nowhere.ts");

    expect(code).toBe(2);
    expect(err).toContain("nowhere.ts could not be loaded.");
    expect(err).toContain("Cannot find module 'nowhere.ts'");
  });
});

test.each(["--help", "-h", "attack --help"])("%s explains it", async (line) => {
  const { code, out } = await run(line);

  expect(code).toBe(0);
  expect(out).toContain("Usage: dawn <command> <file>");
});

test("loads a module as it is seen from the folder, and writes to the two places", async () => {
  const folder = mkdtempSync(path.join(tmpdir(), "dawn-io-"));

  try {
    writeFileSync(
      path.join(folder, "createApp.mjs"),
      "export default () => 1;",
    );
    // Vitest reads JSX, and Node does not. So this one says what Node would.
    writeFileSync(
      path.join(folder, "Root.mjs"),
      `throw new TypeError('Unknown file extension ".tsx" for ${folder}/Root.tsx');`,
    );

    const stdout = new PassThrough();
    const stderr = new PassThrough();
    const io = createIo(folder, { stdout, stderr });

    io.out("found");
    io.err("wrong");

    expect(`${stdout.read()}`).toBe("found\n");
    expect(`${stderr.read()}`).toBe("wrong\n");
    expect(await io.load("createApp.mjs")).toHaveProperty("default");
    await expect(io.load("Root.mjs")).rejects.toThrow("Root.tsx is for JSX");
  } finally {
    rmSync(folder, { recursive: true });
  }
});
