import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "tsdown";
import ts from "typescript";
import { packages, workspace } from "./packages.mjs";

const artifacts = path.join(workspace, ".artifacts");
const consumer = mkdtempSync(path.join(tmpdir(), "dawn-consumer-"));

const run = (command, args, cwd = consumer, env = {}) => {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      stdio: "pipe",
      env: { ...process.env, ...env },
    });
  } catch (error) {
    throw new Error(
      `${command} ${args.join(" ")} failed:\n${error.stdout}\n${error.stderr}`,
      { cause: error },
    );
  }
};

/** Puts a package that passed next to its checksum, where publish.yml finds it. */
const stage = ({ name }, tarball) => {
  const directory = path.join(artifacts, "release", name);
  const file = path.basename(tarball);
  const hash = createHash("sha256").update(readFileSync(tarball)).digest("hex");

  mkdirSync(directory, { recursive: true });
  copyFileSync(tarball, path.join(directory, file));
  writeFileSync(path.join(directory, "SHA256SUMS"), `${hash}  ${file}\n`);
};

const listEntries = ({ exports = {}, bin = {} }) =>
  [
    ...Object.values(exports).flatMap(({ types, import: source }) => [
      types,
      source,
    ]),
    ...Object.values(bin),
  ].map((file) => path.normalize(file));

/** What an app downloads for this, in bytes, minified and with gzip. */
const measure = async (code) => {
  const entry = path.join(consumer, "measured.js");

  writeFileSync(entry, code);

  const { bundles } = await build({
    config: false,
    cwd: consumer,
    entry: { measured: entry },
    platform: "neutral",
    minify: true,
    dts: false,
    write: false,
    clean: false,
    logLevel: "error",
    // An app has React anyway.
    deps: { neverBundle: [/^react/], alwaysBundle: [/./] },
  });

  return gzipSync(
    bundles
      .flatMap(({ chunks }) => chunks.map((chunk) => chunk.code ?? ""))
      .join(""),
  ).byteLength;
};

// A little more than it is today, so that nobody makes it heavy without noticing.
const SIZES = {
  Dawn: {
    code: 'export { Dawn } from "@priemskiyyy/dawn";',
    limit: 3_850,
  },
  "Dawn and follow": {
    code: 'export { Dawn, follow } from "@priemskiyyy/dawn";',
    limit: 4_800,
  },
  "run and listen": {
    code: 'export { listen, run } from "@priemskiyyy/dawn/node";',
    limit: 1_450,
  },
  "dawn-react": {
    code: 'export * from "@priemskiyyy/dawn-react";',
    limit: 680,
  },
};

/** Uses what is published like an app does, and like its tests do. */
const APP = `import { Dawn, follow, type Status } from "@priemskiyyy/dawn";
import { attack, createMockPart, createTestClock, waterfall } from "@priemskiyyy/dawn/testing";
import type { Register } from "@priemskiyyy/dawn-react";

export type Registered = Register;

type User = string & { kind: "user" };

let user: User | null = null;
const listeners = new Set<() => void>();
const said: string[] = [];

const createApp = () =>
  new Dawn({
    parts: {
      silo: { part: { start: () => Promise.resolve() } },
      account: {
        part: follow({
          source: {
            get: () => user,
            subscribe: (listener) => {
              listeners.add(listener);

              return () => {
                listeners.delete(listener);
              };
            },
          },
          id: (now) => now,
          each: (id) => ({ start: () => said.push(id) }),
        }),
        needs: ["silo"],
      },
      flags: { part: { start: () => Promise.reject(new Error("offline")) }, optional: "1s" },
    },
  });

const app = createApp();
const now: Status<"silo" | "account" | "flags"> = await app.start();

console.log(JSON.stringify(now));
console.log(JSON.stringify(await app.dispose()));
console.log(JSON.stringify((await attack(() => createApp().with({ flags: {
  start: () => Promise.reject(new Error("offline")),
} }), { slow: 5 }))));

const time = createTestClock();
const content = createMockPart();
const test = new Dawn({ parts: { content: { part: content } }, clock: time.clock });
const start = test.start();

await time.pass(20);
content.up();
await start;
console.log(waterfall(test, 5));
`;

/** The types are published too, so a slip has to be one there. */
const SLIP = `import { Dawn } from "@priemskiyyy/dawn";

export const slip = new Dawn({ parts: { silo: {}, page: { needs: ["sil"] } } });
`;

/** One that needs the names of a registered app. */
const PAGE_SLIP = `import { useDawn } from "@priemskiyyy/dawn-react";

export const useSlip = () => useDawn().with({ sil: {} });
`;

/** The page of an app, with React on the server. */
const PAGE = `import { Dawn } from "@priemskiyyy/dawn";
import { DawnProvider, useDawn, useDawnStatus, type FailedProps } from "@priemskiyyy/dawn-react";
import { renderToString } from "react-dom/server";

const app = new Dawn({
  parts: {
    theme: { provide: (children) => <main>{children}</main> },
    silo: { part: { start: () => Promise.resolve() } },
    flags: { part: { start: () => Promise.reject(new Error("offline")) }, optional: "0s" },
  },
});

declare module "@priemskiyyy/dawn-react" {
  interface Register {
    app: typeof app;
  }
}

const Failed = ({ problems, retry }: FailedProps) => (
  <button onClick={retry}>{problems.map(({ part }) => part).join()}</button>
);

const Missing = () => {
  const now = useDawnStatus();
  const { explain } = useDawn();
  const missing: "theme" | "silo" | "flags" | undefined =
    now.status === "ready" ? now.without[0] : undefined;

  return <p>{explain().length} without {missing}</p>;
};

await app.start();
console.log(
  renderToString(
    <DawnProvider app={app} failed={Failed}>
      <Missing />
    </DawnProvider>,
  ),
);
`;

/** What a server is like for the command: written for a bundler, it talks, holds something open and forgets a promise. */
const SHOP = {
  "src/openDisk.ts": `export const openDisk = async (): Promise<void> => {
  console.log("the disk talks");
};
`,
  "src/createApp.ts": `import { createServer } from "node:http";
import { Dawn } from "@priemskiyyy/dawn";
import { openDisk } from "src/openDisk";

createServer().listen(0);

export const createApp = () =>
  new Dawn({ parts: { silo: { part: { start: openDisk } }, http: { needs: ["silo"] } } });
`,
  "src/forgetful.ts": `import { createApp } from "./createApp";

const forget = async () => {
  throw new Error("nobody awaits");
};

forget();

export default createApp;
`,
  "src/leaving.ts": `process.exit(0);
`,
  "src/loading.ts": `await new Promise(() => {});
`,
};

/** The installed command, on files that nobody has compiled. */
const verifyCommand = () => {
  mkdirSync(path.join(consumer, "src"));

  for (const [file, code] of Object.entries(SHOP)) {
    writeFileSync(path.join(consumer, file), code);
  }

  const dawn = (...args) => {
    const { signal, status, stdout, stderr } = spawnSync(
      "node_modules/.bin/dawn",
      args,
      { cwd: consumer, encoding: "utf8", timeout: 20_000 },
    );

    assert.equal(signal, null, `dawn ${args.join(" ")} never ends`);

    return { status, stdout, stderr };
  };

  const good = dawn("attack", "src/createApp.ts", "--slow", "5", "--json");

  assert.deepEqual(
    [good.status, JSON.parse(good.stdout)],
    [0, { parts: 2, problems: [] }],
    good.stderr,
  );
  assert.match(good.stderr, /the disk talks/);

  assert.deepEqual(dawn("graph", "src/createApp.ts"), {
    status: 0,
    stdout: `flowchart LR\n  p0["silo"]\n  p1["http"]\n  p0 --> p1\n`,
    stderr: "",
  });

  const forgetful = dawn("time", "src/forgetful.ts", "--json");

  assert.equal(forgetful.status, 1, forgetful.stderr);
  assert.deepEqual(JSON.parse(forgetful.stdout).problems, [
    "Nobody waited for it: nobody awaits",
  ]);

  // Whoever ends it before there is a report gets no good end.
  for (const file of ["src/leaving.ts", "src/loading.ts"]) {
    const { status, stdout, stderr } = dawn("time", file);

    assert.deepEqual([status, stdout], [2, ""], `${file}: ${stderr}`);
    assert.match(stderr, /ended before there was a report/);
  }
};

const FORBIDDEN = [ts.SyntaxKind.AnyKeyword, ts.SyntaxKind.ReadonlyKeyword];

const verifyDeclaration = (file) => {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
  );

  const visit = (node) => {
    // `-readonly` takes one away.
    if (ts.isMappedTypeNode(node)) {
      assert(
        node.readonlyToken === undefined ||
          node.readonlyToken.kind === ts.SyntaxKind.MinusToken,
        `${file} adds readonly`,
      );
    }

    assert(
      !FORBIDDEN.includes(node.kind),
      `${file} exposes ${ts.SyntaxKind[node.kind]}`,
    );
    ts.forEachChild(node, visit);
  };

  visit(source);
};

try {
  mkdirSync(artifacts, { recursive: true });
  rmSync(path.join(artifacts, "release"), { recursive: true, force: true });

  const tarballs = packages.map(({ directory, manifest }) => {
    const root = path.join(workspace, directory);

    run("pnpm", ["exec", "publint", "--strict", directory], workspace);

    const [packed] = JSON.parse(
      run(
        "npm",
        ["pack", "--ignore-scripts", "--json", "--pack-destination", artifacts],
        root,
      ),
    );

    const files = packed.files.map((file) => file.path);

    // Whoever ships a copy of Noon ships its license, too.
    const bundled =
      manifest.devDependencies?.["@priemskiyyy/noon"] === undefined
        ? []
        : ["dist/noon/LICENSE"];

    for (const required of [
      "README.md",
      "LICENSE",
      ...bundled,
      ...listEntries(manifest),
    ]) {
      assert(files.includes(required), `${manifest.name} ships no ${required}`);
    }

    assert.deepEqual(
      files.filter((file) =>
        /^src\/|\.(?:test|fixture|contracts)\.|\/contracts\//.test(file),
      ),
      [],
      `${manifest.name} ships files that nobody needs`,
    );

    for (const field of ["dependencies", "optionalDependencies"]) {
      assert.equal(manifest[field], undefined, `${manifest.name} has ${field}`);
    }

    assert(
      manifest.scripts?.["lint:typescript"] !== undefined,
      `${manifest.name} has no lint:typescript, so nobody checks its types`,
    );

    for (const file of readdirSync(path.join(root, "dist"), {
      recursive: true,
    })) {
      const source = path.join(root, "dist", file);

      if (!/\.(?:js|d\.ts)$/.test(file)) {
        continue;
      }

      const text = readFileSync(source, "utf8");

      assert(!/from\s+["']src\//.test(text), `${file} kept the src alias`);
      assert(
        !text.includes('"@priemskiyyy/noon"'),
        `${file} needs Noon, which nobody installs`,
      );

      if (file.endsWith(".d.ts")) {
        verifyDeclaration(source);
      }
    }

    return path.join(artifacts, packed.filename);
  });

  writeFileSync(
    path.join(consumer, "package.json"),
    JSON.stringify({ name: "consumer", private: true, type: "module" }),
  );
  run("npm", [
    "install",
    "--offline",
    "--legacy-peer-deps",
    "--no-audit",
    "--no-fund",
    ...tarballs,
  ]);

  // The peers an app has, at the versions this repository tests.
  mkdirSync(path.join(consumer, "node_modules/@types"), { recursive: true });

  for (const peer of [
    "react",
    "react-dom",
    "@types/react",
    "@types/react-dom",
  ]) {
    symlinkSync(
      path.join(workspace, "node_modules", peer),
      path.join(consumer, "node_modules", peer),
    );
  }

  writeFileSync(path.join(consumer, "app.ts"), APP);
  writeFileSync(path.join(consumer, "page.tsx"), PAGE);

  writeFileSync(
    path.join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        exactOptionalPropertyTypes: true,
        skipLibCheck: false,
        outDir: "out",
        jsx: "react-jsx",
        target: "es2022",
        module: "nodenext",
        lib: ["es2022", "dom"],
        types: [],
      },
    }),
  );

  for (const compiler of [
    "node_modules/.bin/tsc",
    "tools/typescript-7/node_modules/.bin/tsc",
  ]) {
    for (const [slip, code] of [
      [SLIP, "TS2322"],
      [PAGE_SLIP, "TS2561"],
    ]) {
      writeFileSync(path.join(consumer, "slip.ts"), slip);
      assert.throws(
        () => run(path.join(workspace, compiler), ["-p", "."]),
        new RegExp(String.raw`slip\.ts\(3,\d+\): error ${code}`),
      );
    }

    rmSync(path.join(consumer, "slip.ts"));
    run(path.join(workspace, compiler), ["-p", "."]);
  }

  // As it is, because Node takes the types away itself.
  assert.deepEqual(run("node", ["app.ts"]).trimEnd().split("\n"), [
    '{"status":"ready","without":["flags"]}',
    "[]",
    `["\\"flags\\" does not start, and nothing was wrong yet: Error: offline"]`,
    "content █████ 20 ms",
  ]);

  assert.equal(
    run("node", ["out/page.js"]).trim(),
    "<main><p>3<!-- --> without <!-- -->flags</p></main>",
  );

  verifyCommand();

  const sizes = [];

  for (const [name, { code, limit }] of Object.entries(SIZES)) {
    const size = await measure(code);

    assert(size <= limit, `${name} has ${size} bytes, and ${limit} are enough`);
    sizes.push(`${name} ${(size / 1000).toFixed(2)} KB`);
  }

  for (const [index, { manifest }] of packages.entries()) {
    stage(manifest, tarballs[index]);
  }

  console.log(
    `${packages.length} packages: packed, installed, run and type-checked on TypeScript 6 and 7. ${sizes.join(", ")}.`,
  );
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
