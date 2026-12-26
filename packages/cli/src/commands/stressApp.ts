import type { Dawn } from "@priemskiyyy/dawn";
import { stress } from "@priemskiyyy/dawn/testing";
import type { StressOptions } from "@priemskiyyy/dawn/testing";
import type { Report } from "src/types/Report";
import { count } from "src/utils/count";

export const stressApp = async (
  create: () => Dawn,
  options: Required<StressOptions>,
): Promise<Report> => {
  const parts = create().explain().length;
  const { runs, seed } = options;

  return {
    text: `${count(parts, "part")} and ${count(runs, "start")}, with several things wrong at once and the seed ${seed}.`,
    data: { parts, runs, seed },
    problems: await stress(create, options),
  };
};
