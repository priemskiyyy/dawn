import type { Child } from "src/types/Child";
import type { Duration } from "src/types/Duration";
import type { Part } from "src/types/Part";

/** What the list says about one part. Nothing in it changes. */
export type Rule<Name extends string> = {
  name: Name;
  part: Part;
  needs: Name[];
  isOptional: boolean;
  /** How long the app waits for it, in milliseconds. */
  patience: number;
  /** How long the end of the app waits for a start that is not over, in milliseconds. */
  startsWithin: number;
  endsWithin: Duration | undefined;
  provide: (children: Child) => Child;
};
