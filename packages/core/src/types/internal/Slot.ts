import type { Rule } from "src/types/internal/Rule";
import type { SlotState } from "src/types/internal/SlotState";

/** One part of an app while it runs. */
export type Slot<Name extends string> = {
  rule: Rule<Name>;
  needs: Slot<Name>[];

  state: SlotState<Name>;
  /** When the last attempt began, and when it was over. */
  from: number | null;
  until: number | null;

  /** When the app stopped waiting for it, which it never does a second time: it was up, or the app went on without it. `Infinity` until then. */
  freed: number;
  /** Whether it was this one that the app waited for, and not only what it needs. */
  isAwaited: boolean;

  /** Ends the one timer that it has: how long the app waits for its start, how long the end waits for that, or how long its own end may take. */
  stopTimer: () => void;
  /** Tells whoever ends the app that its start is over, in one way or the other. */
  whenOver: () => void;

  /** Resolves when it went down, or never came up. Whatever it needs waits for that. `undefined` when that took no time. */
  down: Promise<undefined> | undefined;
  /** The end of the app is done with it. If it comes up now, it has to go down again. */
  isPassed: boolean;
  /** Its end, once it was told to go and as long as that takes time. */
  ending: Promise<undefined> | undefined;
};
