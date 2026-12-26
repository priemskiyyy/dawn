import type { TrialRunner } from "src/types/internal/TrialRunner";
import { toText } from "src/utils/common/toText";

/** What is broken already when nothing is wrong. Whatever else one could find follows from it. */
export const leaveAlone = async (run: TrialRunner) => {
  const { broken, problems } = await run({ faults: [], isCutShort: false });

  return [
    ...broken.map(
      ({ part, why }) =>
        `"${part}" does not start, and nothing was wrong yet: ${why}`,
    ),
    ...problems.map(
      ({ part, error }) => `"${part}" does not end: ${toText(error)}`,
    ),
  ];
};
