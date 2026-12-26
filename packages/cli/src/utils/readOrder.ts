import { parseArgs } from "node:util";
import type { Command } from "src/types/Command";
import type { Order } from "src/types/Order";

type Name = "slow" | "patience" | "runs" | "seed";

/** Which options mean something, for each command. */
const KNOWN: { [Type in Command]: Name[] } = {
  attack: ["slow", "patience"],
  stress: ["slow", "patience", "runs", "seed"],
  time: ["patience"],
  graph: [],
};

const LIMITS: { [Option in Name]: { least: number; usual: number } } = {
  slow: { least: 1, usual: 30 },
  patience: { least: 1, usual: 2_000 },
  runs: { least: 1, usual: 100 },
  seed: { least: 0, usual: 1 },
};

const isCommand = (word: string): word is Command => Object.hasOwn(KNOWN, word);

const readNumber = (command: Command, name: Name, text?: string) => {
  const { least, usual } = LIMITS[name];

  if (text === undefined) {
    return usual;
  }

  if (!KNOWN[command].includes(name)) {
    throw new Error(`--${name} means nothing to ${command}.`);
  }

  const number = Number.parseInt(text, 10);

  if (!/^\d{1,15}$/.test(text) || number < least) {
    throw new Error(
      `--${name} is a whole number from ${least} on, and not "${text}".`,
    );
  }

  return number;
};

/** Reads what somebody typed behind `dawn`. It throws when that is no order. */
export const readOrder = (given: string[]): Order => {
  const { values, positionals } = parseArgs({
    args: given,
    allowPositionals: true,
    options: {
      slow: { type: "string" },
      patience: { type: "string" },
      runs: { type: "string" },
      seed: { type: "string" },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    return { type: "help" };
  }

  const [command, file, ...rest] = positionals;

  if (command === undefined) {
    throw new Error("What should it do?");
  }

  if (!isCommand(command)) {
    throw new Error(`There is no command "${command}".`);
  }

  if (file === undefined) {
    throw new Error("Which file?");
  }

  if (rest.length > 0) {
    throw new Error("One file at a time.");
  }

  return {
    type: command,
    file,
    isJson: values.json,
    options: {
      slow: readNumber(command, "slow", values.slow),
      patience: readNumber(command, "patience", values.patience),
      runs: readNumber(command, "runs", values.runs),
      seed: readNumber(command, "seed", values.seed),
    },
  };
};
