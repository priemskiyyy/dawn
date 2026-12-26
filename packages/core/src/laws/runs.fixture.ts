import fc from "fast-check";

const { DAWN_APPS = "300", DAWN_SEED } = process.env;

if (DAWN_SEED !== undefined) {
  fc.configureGlobal({ seed: Number(DAWN_SEED) });
}

/** How many random apps each law gets. A few for every run of the tests, and many more at night. */
export const RUNS = Number(DAWN_APPS);
