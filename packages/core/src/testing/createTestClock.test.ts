import { createTestClock } from "src/testing/createTestClock";
import { describe, expect, test } from "vitest";

describe("a clock that a test moves", () => {
  test("runs what is due in its order, also what comes in between", async () => {
    const { clock, pass, waiting } = createTestClock();
    const said: string[] = [];

    const say = (sentence: string) => () => {
      said.push(`${clock.now()} ${sentence}`);
    };

    clock.after(20, say("last"));
    clock.after(10, () => {
      say("first")();
      clock.after(5, say("in between"));
    });
    clock.after(30, say("too late"));

    const stop = clock.after(12, say("never"));

    stop();
    await pass(25);
    expect(said).toEqual(["10 first", "15 in between", "20 last"]);
    expect(clock.now()).toBe(25);
    expect(waiting()).toBe(1);
  });
});
