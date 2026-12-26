import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { workspace } from "./packages.mjs";

const { DAWN_SIBLINGS: siblings = path.join(workspace, "..") } = process.env;

/** Whether there is a checkout of it beside this one, or in the folder that DAWN_SIBLINGS says. */
export const hasSibling = (name) =>
  existsSync(path.join(siblings, name, "package.json"));

/** The tarballs of a library that is not published yet, by the names of its packages. They are built from its last commit, in a copy, so its checkout stays as it is. */
export const packSibling = (name) => {
  const checkout = path.join(siblings, name);

  const call = (command, args, cwd) =>
    execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();

  const commit = call("git", ["rev-parse", "HEAD"], checkout);
  const home = path.join(workspace, ".artifacts/siblings");
  const tarballs = path.join(home, `${name}-${commit}`);

  if (!existsSync(tarballs)) {
    const copy = path.join(home, name);
    const unfinished = path.join(copy, ".tarballs");

    rmSync(copy, { recursive: true, force: true });
    call("git", ["clone", "--quiet", "--shared", checkout, copy], workspace);
    call("pnpm", ["install", "--frozen-lockfile"], copy);
    call("pnpm", ["-r", "--filter", "./packages/**", "build"], copy);
    call(
      "pnpm",
      [
        "-r",
        "--filter",
        "./packages/**",
        "pack",
        "--pack-destination",
        unfinished,
      ],
      copy,
    );
    renameSync(unfinished, tarballs);
    rmSync(copy, { recursive: true, force: true });
  }

  return readdirSync(tarballs).map((file) => path.join(tarballs, file));
};
