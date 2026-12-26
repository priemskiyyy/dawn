import { createContext, use } from "react";
import type { Fault } from "src/types/Fault";
import type { createJournal } from "src/utils/createJournal";

type Lab = {
  journal: ReturnType<typeof createJournal>;
  choose: (fault: Fault) => Promise<void>;
};

export const LabContext = createContext<Lab | undefined>(undefined);

export const useLab = () => {
  const lab = use(LabContext);

  if (lab === undefined) {
    throw new Error("useLab was called outside the provider of the lab.");
  }

  return lab;
};
