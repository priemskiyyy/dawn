import type { StressOptions } from "@priemskiyyy/dawn/testing";
import type { Command } from "src/types/Command";

/** What somebody typed behind `dawn`. */
export type Order =
  | { type: "help" }
  | {
      type: Command;
      /** The module that exports what makes the app. */
      file: string;
      isJson: boolean;
      options: Required<StressOptions>;
    };
