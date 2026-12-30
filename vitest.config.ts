import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vitest/config";

const packages = fileURLToPath(new URL("packages", import.meta.url));

const entries: { [specifier: string]: string } = {
  "@priemskiyyy/dawn": path.join(packages, "core/src/index.ts"),
  "@priemskiyyy/dawn/node": path.join(packages, "core/src/node.ts"),
  "@priemskiyyy/dawn/testing": path.join(packages, "core/src/testing.ts"),
  "@priemskiyyy/dawn-react": path.join(packages, "react/src/index.ts"),
};

// Tests run on the sources, so that nobody tests a build of yesterday. `src/Dawn` belongs to the package whose `/src/` folder holds the importer.
const sources: Plugin = {
  name: "dawn-package-sources",
  enforce: "pre",
  resolveId(specifier, importer) {
    const entry = entries[specifier];

    if (entry !== undefined) {
      return entry;
    }

    const boundary = importer?.lastIndexOf("/src/") ?? -1;

    if (!specifier.startsWith("src/") || boundary < 0) {
      return null;
    }

    const file = `${importer?.slice(0, boundary)}/${specifier}`;
    const extension = [".ts", ".tsx"].find((one) => existsSync(file + one));

    if (extension === undefined) {
      return null;
    }

    return file + extension;
  },
};

/** What `scripts/verify-snippets.mjs` writes there from the README and the documentation, after it compiled. */
const SNIPPETS = [".artifacts/snippets/**/src/**/*.test.{ts,tsx}"];

const TESTS = [
  "packages/**/src/**/*.test.{ts,tsx}",
  "tests/family/src/**/*.test.{ts,tsx}",
];

export default defineConfig(({ mode }) => ({
  plugins: [sources],
  resolve: { dedupe: ["react", "react-dom"] },
  test: {
    globals: false,
    allowOnly: false,
    restoreMocks: true,
    // A planted bug often makes a test hang, and a minute for each of them is a long night. The laws have their own.
    testTimeout: 15_000,
    include: mode === "snippets" ? SNIPPETS : TESTS,
    coverage: {
      provider: "v8",
      reportsDirectory: ".artifacts/coverage",
      include: ["packages/**/src/**/*.{ts,tsx}"],
      exclude: [
        "**/*.test.{ts,tsx}",
        "**/*.fixture.{ts,tsx}",
        "**/*.contracts.{ts,tsx}",
        "**/types/**",
      ],
      reporter: ["text", "json-summary"],
      thresholds: {
        lines: 100,
        statements: 100,
        functions: 100,
        branches: 100,
      },
    },
  },
}));
