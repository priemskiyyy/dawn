import { setImmediate } from "node:timers/promises";
import { inspect } from "node:util";
import type { Dawn } from "@priemskiyyy/dawn";
import type { StressOptions } from "@priemskiyyy/dawn/testing";
import { attackApp } from "src/commands/attackApp";
import { stressApp } from "src/commands/stressApp";
import { timeApp } from "src/commands/timeApp";
import type { Command } from "src/types/Command";
import type { Io } from "src/types/Io";
import type { Order } from "src/types/Order";
import type { Report } from "src/types/Report";
import { CommandError } from "src/utils/CommandError";
import { drawGraph } from "src/utils/drawGraph";
import { findCreate } from "src/utils/findCreate";
import { formatProblems } from "src/utils/formatProblems";
import { getMessage } from "src/utils/getMessage";
import { readOrder } from "src/utils/readOrder";

const USAGE = `Usage: dawn <command> <file> [options]

  attack    starts your app again and again, each time with one thing wrong
  stress    the same with several things wrong at once
  time      starts it once, draws where the time went, and ends it
  graph     draws who waits for whom, for Mermaid. Starts nothing

  <file>        a module with what makes a new app, as its default export or as createApp
  --slow        how many milliseconds late a slow part is (30)
  --patience    after how many milliseconds something hangs (2000)
  --runs        how often stress starts your app (100). Every two mistakes of 8 parts take 300
  --seed        the same seed does the same again (1)
  --json        for a program

It starts the parts that are in the file, so give it one with mocks for whatever costs money.
Exits with 0 when no problem was found, with 1 when there was one, and with 2 when it could not do it.`;

const CHECKS: {
  [Type in Exclude<Command, "graph">]: (
    create: () => Dawn,
    options: Required<StressOptions>,
  ) => Promise<Report>;
} = { attack: attackApp, stress: stressApp, time: timeApp };

const load = async (file: string, io: Io) => {
  try {
    return await io.load(file);
  } catch (error) {
    if (error instanceof CommandError) {
      throw error;
    }

    throw new Error(`${file} could not be loaded.`, { cause: error });
  }
};

const runOrder = async (order: Order, io: Io) => {
  if (order.type === "help") {
    io.out(USAGE);

    return 0;
  }

  const { type, file, isJson, options } = order;
  const create = findCreate(await load(file, io), file);

  if (type === "graph") {
    const rows = create().explain();

    io.out(isJson ? JSON.stringify(rows, null, 2) : drawGraph(rows));

    return 0;
  }

  const { text, data, problems } = await CHECKS[type](create, options);

  // Node says only after a turn that nobody waited for something, and an app can be over before that.
  await setImmediate();

  const all = [
    ...problems,
    ...io.failed.map((error) => `Nobody waited for it: ${getMessage(error)}`),
  ];

  if (isJson) {
    io.out(JSON.stringify({ ...data, problems: all }, null, 2));
  } else {
    io.out(`${text}\n\n${formatProblems(all)}`);
  }

  return Math.min(all.length, 1);
};

/** With the place where it happened, as a file may import a hundred others. */
const describe = (error: unknown) => {
  if (error instanceof CommandError) {
    return error.message;
  }

  if (error instanceof Error && error.cause !== undefined) {
    return `${error.message}\n\n${inspect(error.cause)}`;
  }

  return inspect(error);
};

/** Does what somebody typed behind `dawn`, and gives back the code to exit with. */
export const runCli = async (given: string[], io: Io) => {
  let order: Order;

  try {
    order = readOrder(given);
  } catch (error) {
    io.err(`${getMessage(error)}\n\n${USAGE}`);

    return 2;
  }

  try {
    return await runOrder(order, io);
  } catch (error) {
    io.err(describe(error));

    return 2;
  }
};
