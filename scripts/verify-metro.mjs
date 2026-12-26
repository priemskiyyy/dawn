import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { packages, workspace } from "./packages.mjs";

// Bundles the example with Metro, as an app of yours is, and lets Hermes compile it. Nothing runs: this says that every file is found and that the engine of a phone can read it.

const app = path.join(workspace, "examples/expo");
const output = path.join(workspace, ".artifacts/metro");

rmSync(output, { recursive: true, force: true });

const bundle = async (platform) => {
  const directory = path.join(output, platform);

  await promisify(execFile)(
    process.execPath,
    [
      path.join(app, "node_modules/expo/bin/cli"),
      "export",
      "--platform",
      platform,
      "--output-dir",
      directory,
      "--source-maps",
    ],
    {
      cwd: app,
      env: {
        ...process.env,
        CI: "1",
        EXPO_NO_TELEMETRY: "1",
        EXPO_OFFLINE: "1",
      },
    },
  );

  const { fileMetadata } = JSON.parse(
    readFileSync(path.join(directory, "metadata.json"), "utf8"),
  );

  const file = path.join(directory, fileMetadata[platform].bundle);

  assert(file.endsWith(".hbc"), `Hermes did not compile ${file}`);

  const { sources } = JSON.parse(readFileSync(`${file}.map`, "utf8"));

  return sources;
};

const { dependencies } = JSON.parse(
  readFileSync(path.join(app, "package.json"), "utf8"),
);

const siblings = Object.keys(dependencies).filter(
  (name) =>
    name.startsWith("@priemskiyyy/") &&
    !packages.some(({ manifest }) => manifest.name === name),
);

const wanted = [
  // The command is for a computer, and the app does not ask for it.
  ...packages
    .filter(({ manifest }) => dependencies[manifest.name] !== undefined)
    .map(({ directory }) => `${directory}/dist/`),
  ...siblings.map((name) => `/node_modules/${name}/dist/`),
];

for (const platform of ["ios", "android"]) {
  const sources = await bundle(platform);

  for (const place of wanted) {
    assert(
      sources.some((source) => source.includes(place)),
      `${place} is not in the bundle for ${platform}`,
    );
  }

  assert(
    sources.every((source) => !source.includes("packages/core/dist/node")),
    "What is for servers is in the bundle of a phone",
  );
}

console.log(
  `Dawn, its provider and ${siblings.length} packages of the same family from npm are bundled with Metro and compiled with Hermes, for iOS and for Android.`,
);
