import type { Problem } from "src/types/Problem";
import type { Status } from "src/types/Status";

/** What became of an app in a trial. */
export type Outcome = {
  /** Before anybody tried again. */
  first: Status;
  /** What is not up after everything had its time and enough tries, and why. */
  broken: { part: string; why: string }[];
  /** What did not end well. */
  problems: Problem[];
};
