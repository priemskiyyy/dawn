import type { Problem } from "src/types/Problem";

export type SlotState<Name extends string> =
  | { status: "waits" }
  /** Each attempt is an object of its own. An old one may still answer, and says nothing about the new one. */
  | {
      status: "starting";
      /** After this moment the end of the app does not wait for it any more. */
      last: number;
    }
  | { status: "up" }
  /** Each failure has a problem of its own, so a retry that fails in the same way is news. */
  | { status: "failed"; problem: Problem<Name> }
  | { status: "ended" };
