import { createTrialRunner } from "src/testing/internal/createTrialRunner";
import { describeFinding } from "src/testing/internal/describeFinding";
import { generateTrials } from "src/testing/internal/generateTrials";
import { leaveAlone } from "src/testing/internal/leaveAlone";
import { listFindings } from "src/testing/internal/listFindings";
import { shrinkTrial } from "src/testing/internal/shrinkTrial";
import type { Finding } from "src/types/internal/Finding";
import type { Trial } from "src/types/internal/Trial";
import type { StressOptions } from "src/types/StressOptions";
import { createRandom } from "src/utils/common/createRandom";
import type { Dawn } from "src/utils/Dawn";

type Cause = { finding: Finding; trial: Trial };

/** Whether everything that this took is wrong here too. Then it is no news. */
const isExplainedBy = (
  { finding, trial }: Cause,
  other: Finding,
  { faults, isCutShort }: Trial,
) =>
  finding.part === other.part &&
  finding.what === other.what &&
  (isCutShort || !trial.isCutShort) &&
  trial.faults.every(({ part, kind }) =>
    faults.some((fault) => fault.part === part && fault.kind === kind),
  );

/**
 * What `attack` does with one thing wrong, this does with several at once: first with every two, and then with more by chance. Whatever breaks is made as small as it gets, so the sentence names only what it takes. Empty is good.
 *
 * The same seed does the same again. Give it another one each night, and keep the one that found something.
 *
 * @example
 * ```ts
 * expect(await stress(createApp, { runs: 500, seed: Date.now() })).toEqual([]);
 * ```
 */
export const stress = async (
  create: () => Dawn,
  { runs = 100, seed = 1, ...limits }: StressOptions = {},
): Promise<string[]> => {
  const run = createTrialRunner(create, limits);
  const already = await leaveAlone(run);

  if (already.length > 0) {
    return already;
  }

  const names = Object.keys(create().options.parts);
  const trials = generateTrials(names, createRandom(seed));
  const causes: Cause[] = [];
  let count = 0;

  for (const trial of trials) {
    if (count === runs) {
      break;
    }

    count += 1;

    const news = listFindings(await run(trial)).filter(
      (finding) =>
        !causes.some((cause) => isExplainedBy(cause, finding, trial)),
    );

    for (const finding of news) {
      causes.push({ finding, trial: await shrinkTrial(trial, finding, run) });
    }
  }

  return causes.map(({ finding, trial }) =>
    describeFinding(finding, trial, seed),
  );
};
