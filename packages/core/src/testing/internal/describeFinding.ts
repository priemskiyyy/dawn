import type { Finding } from "src/types/internal/Finding";
import type { Trial } from "src/types/internal/Trial";

const describeTrial = ({ faults, isCutShort }: Trial) => {
  const reasons = faults.map(({ part, kind }) => `"${part}" ${kind}`);

  if (isCutShort) {
    reasons.push("the app ends while it starts");
  }

  if (reasons.length === 0) {
    return ", and nothing was wrong yet";
  }

  return ` when ${reasons.join(" and ")}`;
};

/** With the seed, because a test that takes another one each time says it nowhere else. */
export const describeFinding = (
  { part, what, why }: Finding,
  trial: Trial,
  seed: number,
) => `"${part}" ${what}${describeTrial(trial)}: ${why} (seed ${seed})`;
