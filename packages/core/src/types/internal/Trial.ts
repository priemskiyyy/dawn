import type { Fault } from "src/types/internal/Fault";

/** What happens to an app once. */
export type Trial = {
  faults: Fault[];
  /** Somebody ends the app while it still starts. */
  isCutShort: boolean;
};
