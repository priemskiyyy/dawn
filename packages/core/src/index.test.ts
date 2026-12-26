import { expect, test } from "vitest";
import * as core from "@priemskiyyy/dawn";
import * as testing from "@priemskiyyy/dawn/testing";

test("exports nothing by accident", () => {
  expect(Object.keys(core)).toEqual(["Dawn", "follow"]);
  expect(Object.keys(testing)).toEqual([
    "attack",
    "createMockPart",
    "createTestClock",
    "stress",
    "waterfall",
  ]);
});
