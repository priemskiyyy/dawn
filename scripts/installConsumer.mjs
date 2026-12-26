import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync } from "node:fs";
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

/** Copies an app out of `tests`, gives it Dawn and these tarballs as they are packed, and compiles it. */
export const installConsumer = ({ consumer, name, tarballs }) => {
  // What is packed has to be what is written now.
  call("pnpm", ["--filter", "@priemskiyyy/dawn", "build"], workspace);

  const [dawn] = JSON.parse(
    call(
      "npm",
      ["pack", "--json", "--pack-destination", consumer],
      path.join(workspace, "packages/core"),
    ),
  );

  const home = path.join(workspace, "tests", name);
  const modules = path.join(consumer, "node_modules");

  for (const file of ["package.json", "tsconfig.json", "src"]) {
    cpSync(path.join(home, file), path.join(consumer, file), {
      recursive: true,
    });
  }

  // What comes from npm was installed by the workspace, which has a lockfile and takes nothing that is younger than a day.
  if (existsSync(path.join(home, "node_modules"))) {
    cpSync(path.join(home, "node_modules"), modules, {
      recursive: true,
      dereference: true,
    });
  }

  for (const tarball of [path.join(consumer, dawn.filename), ...tarballs]) {
    const [, sibling] = path
      .basename(tarball)
      .match(/^\w+-(.+)-\d+(?:\.\d+){2}\.tgz$/);

    const target = path.join(modules, "@priemskiyyy", sibling);

    mkdirSync(target, { recursive: true });
    call("tar", ["-xzf", tarball, "-C", target, "--strip-components=1"]);
  }

  call(path.join(workspace, "node_modules/.bin/tsc"), [], consumer);
};
