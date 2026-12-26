import { describeAnswer } from "src/utils/internal/describeAnswer";
import { expect, test } from "vitest";

test("an answer that nobody knows is refused, and not left out of the log", () => {
  expect(() => {
    Reflect.apply(describeAnswer, undefined, [{ status: "asleep" }, 1]);
  }).toThrow(new Error('Dawn: nobody expected {"status":"asleep"}.'));
});
