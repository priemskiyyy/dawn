import * as react from "src/index";
import { expect, test } from "vitest";

test("what the package exports", () => {
  expect(new Set(Object.keys(react))).toEqual(
    new Set(["DawnProvider", "useDawn", "useDawnStatus"]),
  );
});
