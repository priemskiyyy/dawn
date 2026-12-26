import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { build, createServer } from "vite";
import { workspace } from "./packages.mjs";

// Runs Dawn in Hermes, the engine of React Native, on random apps, and compares every millisecond with the arithmetic and with Node. It is the engine of a phone and not a phone.
//
// npm has no Hermes that runs on a computer. Build the one of your React Native, and say where it is:
//
//   git clone --depth 1 --branch hermes-v260318099.0.5 https://github.com/facebook/hermes
//   cmake -S hermes -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DHERMES_UNICODE_LITE=ON
//   ninja -C build hermes
//   HERMES=build/bin/hermes pnpm test:hermes

const { HERMES, DAWN_APPS = "2000" } = process.env;

if (HERMES === undefined) {
  console.error("HERMES has to name a hermes that runs here, see the script.");
  process.exit(1);
}

const example = createRequire(
  path.join(workspace, "examples/expo/package.json"),
);

const { transformAsync } = example("@babel/core");

// What React Native brings on a phone. Hermes on a computer has a `setTimeout` that never waits, so this one looks at the clock until it is time.
const PHONE = `
globalThis.DAWN_SAY = typeof print === "undefined" ? console.log : print;
if (typeof console === "undefined") { globalThis.console = { log: print, warn: print, error: print }; }
if (typeof performance === "undefined") {
  globalThis.performance = { now: () => Date.now() };
  const soon = globalThis.setTimeout;
  const waiting = new Set();
  globalThis.setTimeout = (run, length = 0, ...rest) => {
    const timer = {};
    const due = Date.now() + length;
    const look = () => {
      if (!waiting.has(timer)) { return; }
      if (Date.now() < due) { soon(look); return; }
      waiting.delete(timer);
      run(...rest);
    };
    waiting.add(timer);
    soon(look);
    return timer;
  };
  globalThis.clearTimeout = (timer) => { waiting.delete(timer); };
}
`;

const server = await createServer({
  configFile: path.join(workspace, "vitest.config.ts"),
  root: workspace,
  logLevel: "error",
  server: { middlewareMode: true, watch: null },
  appType: "custom",
});

const load = (file) =>
  server.ssrLoadModule(path.join(workspace, "packages/core/src", file));

const fc = await import("fast-check");
const { ways } = await load("laws/ways.fixture.ts");

await server.close();

const apps = fc.sample(ways, Number(DAWN_APPS));
const output = path.join(workspace, ".artifacts/hermes");

await build({
  configFile: path.join(workspace, "vitest.config.ts"),
  root: workspace,
  logLevel: "error",
  build: {
    outDir: output,
    emptyOutDir: true,
    minify: false,
    target: "es2022",
    lib: {
      entry: path.join(workspace, "packages/core/src/laws/hermes.fixture.ts"),
      formats: ["iife"],
      name: "Laws",
      fileName: () => "bundle.js",
    },
  },
});

// As Metro does it, so that Hermes sees what it sees in an app.
const { code } = await transformAsync(
  readFileSync(path.join(output, "bundle.js"), "utf8"),
  {
    babelrc: false,
    configFile: false,
    compact: false,
    filename: "hermes.js",
    presets: [
      [
        example.resolve("@react-native/babel-preset"),
        {
          enableBabelRuntime: false,
          unstable_transformProfile: "hermes-stable",
        },
      ],
    ],
  },
);

const program = path.join(output, "program.cjs");

writeFileSync(
  program,
  `${PHONE}\nglobalThis.DAWN_WAYS = ${JSON.stringify(apps)};\n${code}`,
);

const read = (engine, args) => {
  const printed = execFileSync(engine, args, {
    encoding: "utf8",
    maxBuffer: 1e9,
  });

  const answer = JSON.parse(printed.trimEnd().split("\n").at(-1));

  assert.equal(answer.error, undefined, `${engine}: ${answer.error}`);

  return answer;
};

const hermes = read(HERMES, ["-O", "-Xmicrotask-queue", program]);
const node = read(process.execPath, [program]);

for (const [index, { wrong }] of hermes.apps.entries()) {
  assert.deepEqual(
    wrong,
    [],
    `Not the arithmetic: ${JSON.stringify(apps[index])}`,
  );
}

assert.equal(hermes.apps.length, apps.length);
assert.deepEqual(hermes, node);
assert.deepEqual(hermes.stress, []);
assert.match(hermes.circle, /That is a circle/);
assert.match(hermes.time, /is no time/);
assert(hermes.story.includes("gone: TypeError: gone"));
// When the part that fails is heard of between them, nobody promises.
assert.deepEqual(
  hermes.story.filter((line) => /^(?:ada|bob) /.test(line)),
  ["ada in", "ada out", "ada left", "bob in", "bob out"],
);

console.log(
  `${apps.length} random apps are in Hermes at every millisecond what the arithmetic and Node say.`,
);
