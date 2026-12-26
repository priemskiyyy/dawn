import type { Child } from "src/types/Child";
import type { Duration } from "src/types/Duration";
import type { Part } from "src/types/Part";

/** An `Entry` for code that does not care which instance it holds. */
export type LooseEntry<Name extends string> = {
  part?: Part;
  needs?: Name[];
  provide?(children: Child, part: unknown): Child;
  within?: Duration;
  optional?: Duration;
  endsWithin?: Duration;
};
