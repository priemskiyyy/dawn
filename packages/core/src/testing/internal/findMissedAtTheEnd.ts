import type { Fault } from "src/types/internal/Fault";
import type { TrialRunner } from "src/types/internal/TrialRunner";

/** Without whom this part does not end: each of the others goes alone and first, while the rest stays longer than the part. */
export const findMissedAtTheEnd = async (
  part: string,
  { names, run }: { names: string[]; run: TrialRunner },
) => {
  const missed: string[] = [];

  for (const suspect of names) {
    if (suspect === part) {
      continue;
    }

    const faults = names.flatMap<Fault>((name) => {
      const late: Fault = { part: name, kind: "ends late" };

      if (name === suspect) {
        return [];
      }

      if (name === part) {
        return [late];
      }

      return [late, late];
    });

    const { problems } = await run({ faults, isCutShort: false });

    if (problems.some((problem) => problem.part === part)) {
      missed.push(suspect);
    }
  }

  return missed;
};
