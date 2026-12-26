import { RUNS } from "src/laws/runs.fixture";

/** For a law: long enough for all of its apps, and short enough to notice one that hangs. */
export const patient = { timeout: 15_000 + RUNS * 10 };
