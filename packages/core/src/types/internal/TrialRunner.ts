import type { Outcome } from "src/types/internal/Outcome";
import type { Trial } from "src/types/internal/Trial";

/** Makes a new app, does this to it, and tells what became of it. */
export type TrialRunner = (trial: Trial) => Promise<Outcome>;
