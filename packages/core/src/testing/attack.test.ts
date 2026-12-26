import { createServer } from "node:http";
import { attack } from "src/testing/attack";
import { createGoodApp } from "src/testing/createGoodApp.fixture";
import { createHastyApp } from "src/testing/createHastyApp.fixture";
import { createImpatientApp } from "src/testing/createImpatientApp.fixture";
import { createStore } from "src/testing/createStore.fixture";
import { stress } from "src/testing/stress";
import { wait } from "src/utils/common/wait";
import { createSession } from "src/utils/createSession.fixture";
import { Dawn } from "src/utils/Dawn";
import { findPort } from "src/utils/findPort.fixture";
import { follow } from "src/utils/follow";
import { hang } from "src/utils/hang.fixture";
import { listen } from "src/utils/listen";
import { readUser } from "src/utils/readUser.fixture";
import { describe, expect, test } from "vitest";

const breaks = (sentence: string) => () => {
  throw new Error(sentence);
};

describe("attack", () => {
  test("has nothing to say about a good app", async () => {
    expect(await attack(createGoodApp, { slow: 10 })).toEqual([]);
  });

  test("has nothing to say about a Dawn inside of it, and about one that belongs to an account", async () => {
    const create = () => {
      const inside = () =>
        new Dawn({ parts: { db: { part: { start: () => wait(1) } } } });

      const account = follow({
        source: createSession({ status: "in", user: "ada" }),
        id: readUser,
        each: inside,
      });

      return new Dawn({
        parts: {
          shop: { part: inside() },
          account: { part: account, needs: ["shop"] },
        },
      });
    };

    expect(await attack(create, { slow: 10 })).toEqual([]);
  });

  test("finds a need for the start that nobody wrote down", async () => {
    const create = () => {
      const silo = createStore();

      return new Dawn({
        parts: {
          silo: { part: silo },
          session: {
            part: {
              start: async () => {
                await Promise.resolve();
                await Promise.resolve();
                silo.read();
              },
            },
          },
        },
      });
    };

    expect(await attack(create, { slow: 10 })).toEqual([
      '"session" breaks when "silo" is slow. Does it need "silo"?',
    ]);
  });

  test("finds one that has to start before somebody else", async () => {
    const create = () => {
      let isRunning = false;

      return new Dawn({
        parts: {
          patch: {
            part: {
              start: () => {
                if (isRunning) {
                  throw new Error("too late");
                }
              },
            },
          },
          http: {
            part: {
              start: () => {
                isRunning = true;
              },
            },
          },
        },
      });
    };

    expect(await attack(create, { slow: 10 })).toEqual([
      '"patch" breaks when it is slow itself: Error: too late',
      '"patch" cannot be started a second time, so a retry does not help: Error: too late',
    ]);
  });

  test("finds a need for the end that nobody wrote down", async () => {
    const create = () => {
      const silo = createStore();

      return new Dawn({
        parts: {
          silo: { part: silo },
          other: {},
          session: { part: { dispose: silo.read } },
        },
      });
    };

    expect(await attack(create, { slow: 10 })).toEqual([
      '"session" does not end when "silo" is gone already. Does it need "silo"?',
    ]);
  });

  test("finds that need also when the part is up only after a while", async () => {
    const create = () => {
      const silo = createStore();

      return new Dawn({
        parts: {
          silo: { part: silo },
          settings: { part: { start: () => wait(10) } },
          session: { part: { dispose: silo.read }, needs: ["settings"] },
        },
      });
    };

    expect(await attack(create, { slow: 10 })).toEqual([
      '"session" does not end when "silo" is gone already. Does it need "silo"?',
    ]);
  });

  test("finds a part that starts only once", async () => {
    const create = () => {
      let count = 0;

      return new Dawn({
        parts: {
          once: {
            part: {
              start: async () => {
                await Promise.resolve();
                count += 1;

                if (count > 1) {
                  throw new Error("started already");
                }
              },
            },
          },
        },
      });
    };

    expect(await attack(create, { slow: 10 })).toEqual([
      '"once" cannot be started a second time, so a retry does not help: Error: started already',
    ]);
  });

  test("has nothing to say about a server that listens", async () => {
    const port = await findPort();

    const create = () =>
      new Dawn({ parts: { http: { part: listen(createServer(), port) } } });

    expect(await attack(create, { slow: 10 })).toEqual([]);
    expect(await stress(create, { runs: 6, slow: 10 })).toEqual([]);
  });

  test("says each reason of an error that says nothing itself", async () => {
    const create = () =>
      new Dawn({
        parts: {
          db: {
            part: {
              start: () => {
                throw new AggregateError([new Error("no IPv6"), "no IPv4"]);
              },
            },
          },
        },
      });

    expect(await attack(create, { slow: 5 })).toEqual([
      '"db" does not start, and nothing was wrong yet: Error: no IPv6, no IPv4',
    ]);
  });

  test("finds one that breaks when another one fails first", async () => {
    const create = () => {
      let count = 0;

      return new Dawn({
        parts: {
          silo: {
            part: {
              start: () => {
                count += 1;
              },
            },
          },
          session: {
            part: {
              start: () => {
                if (count > 1) {
                  throw new Error("two stores");
                }
              },
            },
            needs: ["silo"],
          },
        },
      });
    };

    expect(await attack(create, { slow: 10 })).toEqual([
      '"session" breaks when "silo" fails first.',
    ]);
  });

  test("finds one that is optional and takes the app with it", async () => {
    const create = () => {
      let count = 0;

      return new Dawn({
        parts: {
          flags: {
            part: {
              start: () => {
                count += 1;
              },
            },
            optional: "1s",
          },
          page: {
            part: {
              start: async () => {
                await Promise.resolve();
                await Promise.resolve();

                if (count === 1 && app.now().status !== "idle") {
                  const [flags] = app.explain();

                  if (flags?.status === "failed") {
                    throw new Error("no flags");
                  }
                }
              },
            },
          },
        },
      });
    };

    let app: Pick<Dawn, "now" | "explain"> = create();

    const found = await attack(
      () => {
        const next = create();
        const start = next.with.bind(next);

        // The page asks the app it lives in, which is the one with the fault.
        next.with = (others) => {
          const changed = start(others);

          app = changed;

          return changed;
        };

        return next;
      },
      { slow: 10 },
    );

    expect(found).toEqual([
      '"flags" is optional, and the app is "failed" without it.',
    ]);
  });

  test("finds one that does not end, and one that does not when the app ends early", async () => {
    expect(
      await attack(
        () => new Dawn({ parts: { jobs: { part: { dispose: hang } } } }),
        { slow: 10, patience: 50 },
      ),
    ).toEqual([
      '"jobs" does not end: Error: Dawn: "jobs" did not end within 50ms.',
    ]);

    expect(await attack(createHastyApp, { slow: 30 })).toEqual([
      '"jobs" does not end when the app ends while "silo" starts: Error: not open',
    ]);
  });

  test("finds one that does not end when somebody else ends late, whoever is gone", async () => {
    expect(await attack(createImpatientApp, { slow: 10 })).toEqual([
      '"http" does not end when "jobs" ends late: Error: jobs still run',
    ]);
  });

  test("stops early with one that is broken from the beginning, or hangs", async () => {
    expect(
      await attack(
        () => new Dawn({ parts: { a: { part: { start: breaks("no key") } } } }),
        { slow: 10 },
      ),
    ).toEqual(['"a" does not start, and nothing was wrong yet: Error: no key']);

    expect(
      await attack(
        () => new Dawn({ parts: { a: { part: { start: hang } } } }),
        {
          slow: 10,
          patience: 40,
        },
      ),
    ).toEqual([
      '"a" does not start, and nothing was wrong yet: it is not up after 40 ms',
      '"a" does not end: Error: Dawn: "a" did not end, because its start is not over.',
    ]);
  });

  test("gives nobody more time than you say", async () => {
    const create = () =>
      new Dawn({ parts: { a: { part: { start: () => wait(100) } } } });

    expect(await attack(create, { slow: 50, patience: 20 })).toEqual([
      '"a" does not start, and nothing was wrong yet: it is not up after 20 ms',
      '"a" does not end: Error: Dawn: "a" did not end, because its start is not over.',
    ]);
  });

  test("finds one that fails after the app went on without it", async () => {
    const start = async () => {
      await wait(20);
      throw new Error("offline");
    };

    const create = () =>
      new Dawn({ parts: { a: { part: { start }, optional: "0s" } } });

    expect(await attack(create, { slow: 30 })).toEqual([
      '"a" does not start, and nothing was wrong yet: Error: offline',
    ]);
  });

  test("does not say that something is not up when the app does not wait for it", async () => {
    const create = () =>
      new Dawn({ parts: { a: { part: { start: hang }, optional: "0s" } } });

    expect(await attack(create, { slow: 10, patience: 20 })).toEqual([
      '"a" does not end: Error: Dawn: "a" did not end, because its start is not over.',
    ]);
  });
});
