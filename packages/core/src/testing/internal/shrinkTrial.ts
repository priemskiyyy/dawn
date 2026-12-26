import { listFindings } from "src/testing/internal/listFindings";
import type { Finding } from "src/types/internal/Finding";
import type { Trial } from "src/types/internal/Trial";
import type { TrialRunner } from "src/types/internal/TrialRunner";

/** Takes away whatever is not needed for this finding, one after the other. What is left says why it broke. */
export const shrinkTrial = async (
  trial: Trial,
  finding: Finding,
  run: TrialRunner,
) => {
  const isStillThere = async (smaller: Trial) =>
    listFindings(await run(smaller)).some(
      ({ part, what }) => part === finding.part && what === finding.what,
    );

  let smallest = trial;

  for (const fault of trial.faults) {
    const smaller = {
      ...smallest,
      faults: smallest.faults.filter((other) => other !== fault),
    };

    if (await isStillThere(smaller)) {
      smallest = smaller;
    }
  }

  const whole = { ...smallest, isCutShort: false };

  if (trial.isCutShort && (await isStillThere(whole))) {
    return whole;
  }

  return smallest;
};
