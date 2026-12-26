import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const workspace = fileURLToPath(new URL("../../../../", import.meta.url));

/** The sources that every other test runs on, as one file for a Node without a test runner. */
export const bundle = async (file: string) => {
  const directory = path.join(
    workspace,
    ".artifacts/bundles",
    path.basename(file, ".ts"),
  );

  await build({
    configFile: path.join(workspace, "vitest.config.ts"),
    root: workspace,
    logLevel: "error",
    build: {
      ssr: path.join(workspace, file),
      outDir: directory,
      emptyOutDir: true,
      rolldownOptions: { output: { entryFileNames: "bundle.mjs" } },
    },
  });

  return path.join(directory, "bundle.mjs");
};
