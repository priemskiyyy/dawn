import type { Dawn } from "@priemskiyyy/dawn";
import { attack } from "@priemskiyyy/dawn/testing";
import type { StressOptions } from "@priemskiyyy/dawn/testing";
import type { Report } from "src/types/Report";
import { count } from "src/utils/count";

export const attackApp = async (
  create: () => Dawn,
  { slow, patience }: Required<StressOptions>,
): Promise<Report> => {
  const parts = create().explain().length;

  return {
    text: `${count(parts, "part")}, with one thing wrong at a time.`,
    data: { parts },
    problems: await attack(create, { slow, patience }),
  };
};
