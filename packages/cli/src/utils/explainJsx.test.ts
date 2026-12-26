import { CommandError } from "src/utils/CommandError";
import { explainJsx } from "src/utils/explainJsx";
import { expect, test } from "vitest";

test.each(["src/Root.tsx", "src/Root.jsx"])(
  "%s hears where JSX works when Node cannot read it",
  (file) => {
    const error = new TypeError(
      `Unknown file extension "${file.slice(-4)}" for /notes/${file}`,
    );

    expect(explainJsx(error, "/notes")).toEqual(
      new CommandError(
        `${file} is for JSX, and Node reads none. Install tsx and write NODE_OPTIONS="--import tsx" in front of the command, or call attack(createApp) in a test.`,
      ),
    );
  },
);

test.each([
  new SyntaxError("Unexpected token"),
  new TypeError('Unknown file extension ".txt" for /notes/words.txt'),
  "nothing",
])("%s is told as it is", (error) => {
  expect(explainJsx(error, "/notes")).toBe(error);
});
