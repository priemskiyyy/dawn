import type { Finding } from "src/types/internal/Finding";
import type { Outcome } from "src/types/internal/Outcome";
import { toText } from "src/utils/common/toText";

export const listFindings = ({ broken, problems }: Outcome): Finding[] => [
  ...broken.map<Finding>(({ part, why }) => ({ part, what: "breaks", why })),
  ...problems.map<Finding>(({ part, error }) => ({
    part,
    what: "does not end",
    why: toText(error),
  })),
];
