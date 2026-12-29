import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync } from "node:fs";
import path from "node:path";
import { workspace } from "./packages.mjs";

const call = (command, args, cwd) => {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch (error) {
    throw new Error(
      `${command} ${args.join(" ")} failed:\n${error.stdout}\n${error.stderr}`,
      { cause: error },
    );
  }
};

/** Copies `tests/server`, gives it Dawn as it is packed, and compiles it. */
export const installConsumer = (consumer) => {
  // What is packed has to be what is written now.
  call("pnpm", ["--filter", "@priemskiyyy/dawn", "build"], workspace);

  const [{ filename }] = JSON.parse(
    call(
      "npm",
      ["pack", "--json", "--pack-destination", consumer],
      path.join(workspace, "packages/core"),
    ),
  );

  const home = path.join(workspace, "tests/server");
  const dawn = path.join("node_modules", "@priemskiyyy", "dawn");

  for (const file of ["package.json", "tsconfig.json", "src"]) {
    cpSync(path.join(home, file), path.join(consumer, file), {
      recursive: true,
    });
  }

  // What comes from npm was installed by the workspace, which has a lockfile and takes nothing that is younger than a day.
  cpSync(path.join(home, "node_modules"), path.join(consumer, "node_modules"), {
    recursive: true,
    dereference: true,
    filter: (file) => file !== path.join(home, dawn),
  });

  mkdirSync(path.join(consumer, dawn));
  call("tar", ["-xzf", filename, "-C", dawn, "--strip-components=1"], consumer);
  call(path.join(workspace, "node_modules/.bin/tsc"), [], consumer);
};
