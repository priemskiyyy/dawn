import { createMockPart } from "src/testing/createMockPart";
import { Dawn } from "src/utils/Dawn";
import { describe, expect, test } from "vitest";

class Perk {
  start = () => Promise.resolve();
  dispose = () => {};
  has = (feature: string): boolean => feature === "export";
}

describe("a mock part", () => {
  test("does what the test says, and counts", async () => {
    const mock = createMockPart();
    const first = mock.start();

    mock.fail();
    await expect(first).rejects.toThrow("failed");

    const second = mock.start();

    mock.up();
    await expect(second).resolves.toBeUndefined();
    await mock.dispose();
    expect([mock.starts, mock.disposes]).toEqual([2, 1]);
  });

  test("stands in for a real part whose end takes its time", async () => {
    const db = { start: async () => {}, dispose: async () => {} };
    const app = new Dawn({ parts: { db: { part: db } } });
    const mock = createMockPart();
    const mocked = app.with({ db: mock });
    const start = mocked.start();

    mock.up();
    await start;
    expect(await mocked.dispose()).toEqual([]);
    expect(mock.disposes).toBe(1);
  });

  test("does nothing when nobody started it", () => {
    const mock = createMockPart();

    mock.up();
    mock.fail();
    expect(mock.starts).toBe(0);
  });

  test("stands in for a real part with whatever else that has", async () => {
    const app = new Dawn({
      parts: {
        perk: {
          part: new Perk(),
          provide: (children, perk) => [perk.has("sync"), children],
        },
      },
    });

    const perk = createMockPart({
      has: (feature: string): boolean => feature === "sync",
    });

    const mocked = app.with({ perk });
    const start = mocked.start();

    perk.up();
    expect((await start).status).toBe("ready");
    expect(app.provide("x")).toEqual([false, "x"]);
    expect(mocked.provide("x")).toEqual([true, "x"]);
  });
});
