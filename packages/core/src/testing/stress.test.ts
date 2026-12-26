import { createGoodApp } from "src/testing/createGoodApp.fixture";
import { createHastyApp } from "src/testing/createHastyApp.fixture";
import { createImpatientApp } from "src/testing/createImpatientApp.fixture";
import { createStore } from "src/testing/createStore.fixture";
import { stress } from "src/testing/stress";
import { Dawn } from "src/utils/Dawn";
import { describe, expect, test } from "vitest";

/** Breaks only when two things are wrong at once, which `attack` does not try. */
const createFragileApp = () => {
  const slow = new Set(["silo", "flags"]);

  const isUp = (name: string) => () => {
    slow.delete(name);
  };

  return new Dawn({
    parts: {
      silo: { part: { start: isUp("silo") } },
      flags: { part: { start: isUp("flags") } },
      other: {},
      page: {
        part: {
          start: async () => {
            await Promise.resolve();
            await Promise.resolve();

            if (slow.size === 2) {
              throw new Error("nothing is there");
            }
          },
        },
      },
    },
  });
};

describe("stress", () => {
  test("has nothing to say about a good app", async () => {
    expect(await stress(createGoodApp, { runs: 20, slow: 5 })).toEqual([]);
  });

  test("finds what takes two faults, and names only those", async () => {
    expect(await stress(createFragileApp, { runs: 140, slow: 5 })).toEqual([
      '"page" breaks when "silo" is slow and "flags" is slow: Error: nothing is there (seed 1)',
    ]);
  });

  test("says only what is broken already, because everything else follows from it", async () => {
    const create = () => {
      const silo = createStore();

      return new Dawn({
        parts: {
          page: { part: { start: silo.read } },
          other: { needs: ["page"] },
        },
      });
    };

    expect(await stress(create, { runs: 20, slow: 5 })).toEqual([
      '"page" does not start, and nothing was wrong yet: Error: not open',
    ]);
  });

  test("says so when it breaks only now and then, and without any reason", async () => {
    let starts = 0;

    const create = () =>
      new Dawn({
        parts: {
          page: {
            part: {
              start: () => {
                starts += 1;

                if (starts > 1) {
                  throw new Error("not today");
                }
              },
            },
          },
        },
      });

    expect(await stress(create, { runs: 6, slow: 5 })).toEqual([
      '"page" breaks, and nothing was wrong yet: Error: not today (seed 1)',
    ]);
  });

  test("does not blame an early end that has nothing to do with it", async () => {
    // With this seed, it is first seen together with an early end.
    const options = { runs: 21, slow: 10, seed: 4 };

    expect(await stress(createImpatientApp, options)).toContain(
      '"http" does not end when "jobs" ends late: Error: jobs still run (seed 4)',
    );
  });

  test("names each reason of the same break, and none of them twice", async () => {
    const create = () => {
      const missing = new Set(["disk", "flags"]);

      const isUp = (name: string) => () => {
        missing.delete(name);
      };

      return new Dawn({
        parts: {
          disk: { part: { start: isUp("disk") } },
          flags: { part: { start: isUp("flags") } },
          page: {
            part: {
              start: async () => {
                await Promise.resolve();
                await Promise.resolve();

                if (missing.size > 0) {
                  throw new Error("something is missing");
                }
              },
            },
          },
        },
      });
    };

    const found = await stress(create, { runs: 60, slow: 5 });

    // Without the error, which is another one when the page had something wrong with it as well.
    const reasons = found.map((sentence) => sentence.split(": ")[0]);

    expect(new Set(reasons)).toEqual(
      new Set([
        '"page" breaks when "disk" is slow',
        '"page" breaks when "flags" is slow',
      ]),
    );
    expect(found).toHaveLength(2);
  });

  test("ends what it made fail, or the next app would find a port that is taken", async () => {
    const open = new Set<symbol>();
    let isEndedTwice = false;

    const create = () => {
      const server = Symbol("server");

      return new Dawn({
        parts: {
          http: {
            part: {
              start: () => open.add(server),
              dispose: () => {
                if (!open.delete(server)) {
                  isEndedTwice = true;
                }
              },
            },
          },
        },
      });
    };

    await stress(create, { runs: 6, slow: 5 });
    expect(open.size).toBe(0);
    expect(isEndedTwice).toBe(false);
  });

  test("finds what takes an early end", async () => {
    expect(await stress(createHastyApp, { runs: 21, slow: 15 })).toEqual([
      '"jobs" does not end when "silo" is slow and the app ends while it starts: Error: not open (seed 1)',
    ]);
  });
});
