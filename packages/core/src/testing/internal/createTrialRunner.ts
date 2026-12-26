import { plantFaults } from "src/testing/internal/plantFaults";
import type { AttackOptions } from "src/types/AttackOptions";
import type { Outcome } from "src/types/internal/Outcome";
import type { Trial } from "src/types/internal/Trial";
import type { TrialRunner } from "src/types/internal/TrialRunner";
import { isOverWithin } from "src/utils/common/isOverWithin";
import { wait } from "src/utils/common/wait";
import type { Dawn } from "src/utils/Dawn";

type Limits = Required<AttackOptions>;

// What the app did not wait for has its time too, this often a fifth of `slow`.
const ROUNDS = 20;

/** Who still waits when nobody starts any more waits for ever. */
const isUnderWay = (app: Dawn) =>
  app.explain().some(({ status }) => status === "starting");

const startAndSettle = async (app: Dawn, { slow, patience }: Limits) => {
  const isOver = await isOverWithin(app.start(), patience);

  if (!isOver) {
    return app.now();
  }

  for (let round = 0; round < ROUNDS && isUnderWay(app); round += 1) {
    await wait(slow / 5);
  }

  return app.now();
};

const listBroken = (app: Dawn, patience: number) => {
  const isStuck = app.now().status === "starting";

  return app.explain().flatMap(({ part, status, why }) => {
    if (status === "failed") {
      return [{ part, why: String(why) }];
    }

    if (isStuck && status === "starting") {
      return [{ part, why: `it is not up after ${patience} ms` }];
    }

    return [];
  });
};

const cutShort = async (app: Dawn, { slow, patience }: Limits) => {
  const start = app.start();

  await wait(slow / 3);

  const problems = await app.dispose(`${patience}ms`);

  return { first: await start, broken: [], problems };
};

const letItRun = async (app: Dawn, { faults }: Trial, limits: Limits) => {
  const first = await startAndSettle(app, limits);

  // One that failed may have kept the next one from failing.
  for (const { kind } of faults) {
    if (kind === "fails first") {
      await startAndSettle(app, limits);
    }
  }

  const broken = listBroken(app, limits.patience);
  const problems = await app.dispose(`${limits.patience}ms`);

  return { first, broken, problems };
};

export const createTrialRunner =
  (
    create: () => Dawn,
    { slow = 30, patience = 2_000 }: AttackOptions,
  ): TrialRunner =>
  async (trial): Promise<Outcome> => {
    const limits = { slow, patience };
    const { app, clean } = plantFaults(create(), trial.faults, slow);

    const outcome = trial.isCutShort
      ? await cutShort(app, limits)
      : await letItRun(app, trial, limits);

    // Or the next app would find a port that is taken.
    await isOverWithin(clean(), patience);

    return outcome;
  };
