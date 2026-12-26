import { setTimeout as wait } from "node:timers/promises";
import type { Dawn, Problem, Status } from "@priemskiyyy/dawn";
import { waterfall } from "@priemskiyyy/dawn/testing";
import type { StressOptions } from "@priemskiyyy/dawn/testing";
import type { Report } from "src/types/Report";
import { getMessage } from "src/utils/getMessage";

const ROUND = 10;

/** Who still waits when nobody starts any more waits for ever. */
const isUnderWay = (app: Dawn) =>
  app.explain().some(({ status }) => status === "starting");

/** What is optional may still be on its way, and has its time too. */
const letItArrive = async (app: Dawn, patience: number) => {
  for (let passed = 0; passed < patience; passed += ROUND) {
    if (!isUnderWay(app)) {
      return;
    }

    await wait(ROUND);
  }
};

const listFailed = (status: Status): Problem[] => {
  if (status.status === "failed") {
    return status.problems;
  }

  return [];
};

const describe =
  (what: string) =>
  ({ part, error }: Problem) =>
    `"${part}" ${what}: ${getMessage(error)}`;

export const timeApp = async (
  create: () => Dawn,
  { patience }: Required<StressOptions>,
): Promise<Report> => {
  const app = create();
  const from = performance.now();
  const answer = await app.start();
  const took = Math.round(performance.now() - from);

  await letItArrive(app, patience);

  const chart = waterfall(app);
  const parts = app.explain();
  const failed = listFailed(app.now());
  const unended = await app.dispose(`${patience}ms`);

  return {
    text: `It is ${answer.status} after ${took.toLocaleString("en")} ms.\n\n${chart}`,
    data: { status: answer.status, took, parts },
    problems: [
      ...failed.map(describe("does not start")),
      ...unended.map(describe("does not end")),
    ],
  };
};
