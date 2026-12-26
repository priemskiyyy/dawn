import { createMockPart } from "src/testing/createMockPart";
import type { Duration } from "src/types/Duration";
import { createLab } from "src/utils/createLab.fixture";
import { createSession } from "src/utils/createSession.fixture";
import { Dawn } from "src/utils/Dawn";
import { follow } from "src/utils/follow";
import { hang } from "src/utils/hang.fixture";
import { readUser } from "src/utils/readUser.fixture";
import { describe, expect, test, vi } from "vitest";

const breaks = (what: string) => () => {
  throw new Error(what);
};

/** Starts it, and ends it as soon as it is ready. */
const liveAndEnd = async <Parts>(app: Dawn<Parts>, within: Duration) => {
  await app.start();

  return app.dispose(within);
};

describe("a Dawn inside of a Dawn", () => {
  test("tells the outer one what did not end well", async () => {
    const inner = new Dawn({
      parts: { a: { part: { dispose: breaks("a") } } },
    });

    const app = new Dawn({ parts: { inner: { part: inner } } });

    await app.start();
    expect(await app.dispose()).toEqual([
      { part: "inner", error: new Error("a") },
    ]);
  });

  test("is known as one when it comes from another copy of this package", async () => {
    vi.resetModules();

    const copy = await import("src/utils/Dawn");
    const down = new Error("down");

    const inner = new copy.Dawn({
      parts: { a: { part: { start: () => Promise.reject(down) } } },
    });

    const app = new Dawn({ parts: { inner: { part: inner } } });

    expect(copy.Dawn).not.toBe(Dawn);
    expect((await app.start()).status).toBe("failed");
  });

  test("that ended already counts as one that does not start", async () => {
    const inner = new Dawn({ parts: {} });
    const app = new Dawn({ parts: { inner: { part: inner } } });

    await inner.dispose();
    expect(await app.start()).toEqual({
      status: "failed",
      problems: [
        {
          part: "inner",
          error: new Error("Dawn: it ended already, and does not start again."),
        },
      ],
    });
  });

  test("that comes up late takes the screen for failures away, as anything else does", async () => {
    const { base, takes, pass } = createLab();

    const inner = new Dawn({
      ...base,
      parts: { content: { part: takes("content", 1_500), within: "1s" } },
    });

    const app = new Dawn({ ...base, parts: { inner: { part: inner } } });
    const start = app.start();

    await pass(1_000);
    expect((await start).status).toBe("failed");
    await pass(500);
    expect(app.now()).toEqual({ status: "ready", without: [] });
    await app.dispose();
    expect(inner.now()).toEqual({ status: "ended" });
  });

  test("that comes up right after it said that it failed is up outside too", async () => {
    const { base, pass } = createLab();

    let comeUp = () => {};

    const inner = new Dawn({
      ...base,
      parts: {
        content: {
          part: {
            start: () =>
              new Promise<void>((resolve) => {
                comeUp = resolve;
              }),
          },
          within: "1s",
        },
      },
      onError: () => {
        comeUp();
      },
    });

    const app = new Dawn({ ...base, parts: { inner: { part: inner } } });
    const start = app.start();

    await pass(1_000);
    await start;
    expect(inner.now()).toEqual({ status: "ready", without: [] });
    expect(app.now()).toEqual({ status: "ready", without: [] });
  });

  test("that takes too long says what it waits for", async () => {
    const { base, takes, pass } = createLab();

    const inner = new Dawn({
      ...base,
      parts: {
        content: { part: takes("content", 20_000) },
        flags: { part: takes("flags", 20_000) },
      },
    });

    const app = new Dawn({ ...base, parts: { inner: { part: inner } } });
    const start = app.start();

    await pass(10_000);
    expect(await start).toEqual({
      status: "failed",
      problems: [
        {
          part: "inner",
          error: new Error(
            'Dawn: "inner" took longer than 10000 ms, waiting for "content" and "flags".',
          ),
        },
      ],
    });
  });

  test("has as long to end as the outer one has left", async () => {
    const { base, takes, pass, said } = createLab();

    const inner = new Dawn({
      ...base,
      parts: { jobs: { part: takes("jobs", 0, 15_000) } },
    });

    const app = new Dawn({
      ...base,
      parts: {
        inner: { part: inner },
        http: { part: takes("http", 0, 5_000), needs: ["inner"] },
      },
    });

    const end = liveAndEnd(app, "25s");

    await pass(1);
    await pass(20_000);
    expect(await end).toEqual([]);
    expect(said.at(-1)).toBe("jobs down");
  });

  test("tells everything it has left to go when the time of the outer one is over", async () => {
    const { base, takes, pass, said } = createLab();

    const inner = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 0) },
        jobs: { part: { dispose: hang }, needs: ["db"] },
      },
    });

    const app = new Dawn({ ...base, parts: { inner: { part: inner } } });
    const end = liveAndEnd(app, "2s");

    await pass(1);
    await pass(2_000);
    expect(await end).toEqual([
      {
        part: "inner",
        error: new Error(
          'Dawn: "inner" did not end within 2s, waiting for "jobs".',
        ),
      },
    ]);
    expect(said.at(-1)).toBe("db down");
  });

  test("that failed ends what came up in there", async () => {
    const { base, takes, said, pass } = createLab();

    const inner = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 0) },
        jobs: { part: { start: breaks("jobs") } },
      },
    });

    const app = new Dawn({ ...base, parts: { inner: { part: inner } } });
    const start = app.start();

    await pass(1);
    expect((await start).status).toBe("failed");
    expect(await app.dispose("1s")).toEqual([]);
    expect(said).toEqual(["db starts", "db up", "db down"]);
  });

  test("that still starts begins nothing new once the app ends", async () => {
    const { base, takes, said, pass, errors } = createLab();

    const inner = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 100) },
        jobs: { part: takes("jobs", 100), needs: ["db"] },
      },
    });

    const app = new Dawn({ ...base, parts: { inner: { part: inner } } });
    const start = app.start();

    await pass(10);

    const end = app.dispose("5s");

    await pass(90);
    expect(await end).toEqual([]);
    expect((await start).status).toBe("ended");
    expect(said).toEqual(["db starts", "db up", "db down"]);
    // It ended because it had to, and that is no news.
    expect(errors).toEqual([]);
  });

  test("that still starts begins nothing new either when something waits for it", async () => {
    const jobs = createMockPart();

    const shop = new Dawn({
      parts: {
        db: { part: { start: () => Promise.resolve() } },
        jobs: { part: jobs, needs: ["db"] },
      },
    });

    const app = new Dawn({
      parts: { shop: { part: shop }, http: { part: {}, needs: ["shop"] } },
    });

    const start = app.start();

    expect(await app.dispose()).toEqual([]);
    expect(await start).toEqual({ status: "ended" });
    expect(jobs.starts).toBe(0);
  });

  test("that hangs at the start loses nothing of what is up in there", async () => {
    const { base, takes, said, pass } = createLab();

    const inner = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 0) },
        cache: { part: { start: hang } },
      },
    });

    const app = new Dawn({ ...base, parts: { inner: { part: inner } } });

    const start = app.start();

    await pass(1);

    const end = app.dispose("1s");

    await pass(1_000);
    expect((await start).status).toBe("ended");
    expect(await end).toEqual([
      {
        part: "inner",
        error: new Error(
          'Dawn: "inner" did not end within 1s, waiting for "cache".',
        ),
      },
    ]);
    expect(said.at(-1)).toBe("db down");
  });

  test("names what hangs also when it is further inside", async () => {
    const { base, pass } = createLab();

    const shop = new Dawn({
      ...base,
      parts: { jobs: { part: { dispose: hang } } },
    });

    const city = new Dawn({ ...base, parts: { shop: { part: shop } } });
    const app = new Dawn({ ...base, parts: { city: { part: city } } });

    await app.start();

    const end = app.dispose("1s");

    await pass(1_000);
    expect(await end).toEqual([
      {
        part: "city",
        error: new Error(
          'Dawn: "city" did not end within 1s, waiting for "jobs".',
        ),
      },
    ]);
  });

  test("tells of everything that did not end well, and not only of the first", async () => {
    const inner = new Dawn({
      parts: {
        a: { part: { dispose: breaks("a") } },
        b: { part: { dispose: breaks("b") } },
      },
    });

    const app = new Dawn({ parts: { inner: { part: inner } } });

    await app.start();
    expect(await app.dispose()).toEqual([
      { part: "inner", error: new Error("b") },
      { part: "inner", error: new Error("a") },
    ]);
  });

  test("gets another chance too when somebody asks the app again", async () => {
    let isThere = false;

    const inner = new Dawn({
      parts: {
        flags: {
          part: {
            start: () => {
              if (!isThere) {
                throw new Error("no flags");
              }
            },
          },
          optional: "1s",
        },
      },
    });

    const app = new Dawn({ parts: { inner: { part: inner } } });

    expect((await app.start()).status).toBe("ready");
    expect(inner.now()).toEqual({ status: "ready", without: ["flags"] });
    isThere = true;
    await app.start();
    expect(inner.now()).toEqual({ status: "ready", without: [] });
    await app.dispose();
  });

  test("that somebody else ended says so when the app is asked again", async () => {
    const { base, errors } = createLab();
    const inner = new Dawn({ parts: {} });
    const app = new Dawn({ ...base, parts: { inner: { part: inner } } });

    await app.start();
    await inner.dispose();
    expect((await app.start()).status).toBe("ready");
    await vi.waitUntil(() => errors.length > 0);
    expect(errors).toEqual([
      "inner start: Error: Dawn: it ended already, and does not start again.",
    ]);
  });
});

describe("an account inside of a Dawn", () => {
  test("that did not start is still listened to, and ends with the app", async () => {
    const source = createSession({ status: "in", user: "ada" });
    const said: string[] = [];

    const account = follow({
      source,
      id: readUser,
      each: (user) => ({
        start: () => {
          if (user === "ada") {
            throw new Error("down");
          }

          said.push(`${user} up`);
        },
        dispose: () => said.push(`${user} down`),
      }),
    });

    const app = new Dawn({
      parts: { account: { part: account, optional: "1s" } },
    });

    expect(await app.start()).toEqual({
      status: "ready",
      without: ["account"],
    });
    source.set({ status: "in", user: "bob" });
    await account.flush();
    expect(app.now()).toEqual({ status: "ready", without: [] });
    said.length = 0;
    expect(await app.dispose()).toEqual([]);
    expect(said).toEqual(["bob down"]);
    source.set({ status: "in", user: "eve" });
    await account.flush();
    expect(said).toEqual(["bob down"]);
  });

  test("that is up after all takes the screen for failures away", async () => {
    const source = createSession({ status: "in", user: "ada" });
    const starts: string[] = [];

    const account = follow({
      source,
      id: readUser,
      each: (user) => ({
        start: () => {
          starts.push(user);

          if (starts.length === 1) {
            throw new Error("down");
          }
        },
      }),
    });

    const app = new Dawn({ parts: { account: { part: account } } });

    expect((await app.start()).status).toBe("failed");
    // Nobody knows yet, so nothing is better than before.
    source.set({ status: "loading" });
    await account.flush();
    expect(app.now().status).toBe("failed");
    source.set({ status: "in", user: "ada" });
    await account.flush();
    expect(app.now()).toEqual({ status: "ready", without: [] });
    expect(starts).toEqual(["ada", "ada"]);
    await app.dispose();
  });

  const inAnAccount = (createInner: (user: string) => Dawn) => {
    const source = createSession({ status: "in", user: "ada" });
    const errors: string[] = [];

    const account = follow({
      source,
      id: readUser,
      each: createInner,
      onError: (error) => errors.push(String(error)),
    });

    return { source, account, errors };
  };

  test("that did not start holds nobody up any more once they signed out", async () => {
    const source = createSession({ status: "in", user: "ada" });

    const account = follow({
      source,
      id: readUser,
      each: () => ({ start: breaks("offline") }),
      onError: () => {},
    });

    const app = new Dawn({ parts: { account: { part: account } } });

    expect((await app.start()).status).toBe("failed");
    source.set({ status: "out" });
    await account.flush();
    expect(app.now().status).toBe("ready");
    await app.dispose();
  });

  test("gives what is optional in there another chance when somebody asks the app again", async () => {
    const { ticks } = createLab();
    const socket = createMockPart();
    const feed = createMockPart();

    const { account } = inAnAccount(
      () =>
        new Dawn({
          parts: {
            feed: { part: feed },
            socket: { part: socket, optional: "0s" },
          },
        }),
    );

    const app = new Dawn({ parts: { account: { part: account } } });
    const start = app.start();

    feed.up();
    socket.fail();
    await start;
    await account.flush();
    expect([feed.starts, socket.starts]).toEqual([1, 1]);

    await app.start();
    await account.flush();
    expect([feed.starts, socket.starts]).toEqual([1, 2]);
    socket.fail();
    await ticks();
    await account.start();
    expect([feed.starts, socket.starts]).toEqual([1, 3]);
    await app.dispose();
  });

  test("gives a Dawn of its own as long to end as the app has", async () => {
    const { base, takes, said, pass } = createLab();

    const { account, errors } = inAnAccount(
      () =>
        new Dawn({
          ...base,
          parts: { jobs: { part: takes("jobs", 0, 12_000) } },
        }),
    );

    const app = new Dawn({ ...base, parts: { account: { part: account } } });
    const end = liveAndEnd(app, "25s");

    await pass(1);
    await pass(12_000);
    expect(await end).toEqual([]);
    expect(said.at(-1)).toBe("jobs down");
    expect(errors).toEqual([]);
  });

  test("tells a Dawn that still starts to begin nothing new", async () => {
    const { base, takes, said, pass } = createLab();

    const { account, errors } = inAnAccount(
      () =>
        new Dawn({
          ...base,
          parts: {
            inbox: { part: takes("inbox", 100) },
            push: { part: takes("push", 100), needs: ["inbox"] },
          },
        }),
    );

    const app = new Dawn({ ...base, parts: { account: { part: account } } });

    const start = app.start();

    await pass(10);

    const end = app.dispose("5s");

    await pass(90);
    expect((await start).status).toBe("ended");
    expect(await end).toEqual([]);
    expect(said).toEqual(["inbox starts", "inbox up", "inbox down"]);
    expect(errors).toEqual([]);
  });

  test("does not call it a failure that somebody signed in right before the end", async () => {
    const { base, takes, said, pass } = createLab();

    const { source, account, errors } = inAnAccount(
      () =>
        new Dawn({ ...base, parts: { push: { part: takes("push", 100) } } }),
    );

    source.set({ status: "out" });

    const app = new Dawn({ ...base, parts: { account: { part: account } } });

    await app.start();
    source.set({ status: "in", user: "bob" });
    await pass(10);

    const end = app.dispose("5s");

    await pass(90);
    expect(await end).toEqual([]);
    expect(said).toEqual(["push starts", "push up", "push down"]);
    expect(errors).toEqual([]);
  });

  test("names what hangs in there, and tells the rest to go", async () => {
    const { base, takes, said, pass } = createLab();

    const { account } = inAnAccount(
      () =>
        new Dawn({
          ...base,
          parts: {
            inbox: { part: takes("inbox", 0) },
            push: { part: { dispose: hang }, needs: ["inbox"] },
          },
        }),
    );

    const app = new Dawn({ ...base, parts: { account: { part: account } } });
    const end = liveAndEnd(app, "2s");

    await pass(1);
    await pass(2_000);
    expect(await end).toEqual([
      {
        part: "account",
        error: new Error(
          'Dawn: "account" did not end within 2s, waiting for "push".',
        ),
      },
    ]);
    expect(said.at(-1)).toBe("inbox down");
  });

  test("says what a Dawn in there waits for when it takes too long", async () => {
    const { base, takes, pass } = createLab();

    const { account } = inAnAccount(
      () =>
        new Dawn({ ...base, parts: { push: { part: takes("push", 9_000) } } }),
    );

    const app = new Dawn({
      ...base,
      parts: { account: { part: account, within: "1s" } },
    });

    const start = app.start();

    await pass(1_000);
    expect(await start).toEqual({
      status: "failed",
      problems: [
        {
          part: "account",
          error: new Error(
            'Dawn: "account" took longer than 1000 ms, waiting for "push".',
          ),
        },
      ],
    });
  });

  test("is late by its own name when nothing in there is", async () => {
    const { base, pass } = createLab();
    const source = createSession({ status: "in", user: "ada" });

    const account = follow({
      source,
      id: readUser,
      each: () => ({ start: hang }),
    });

    const app = new Dawn({
      ...base,
      parts: { account: { part: account, within: "1s" } },
    });

    const start = app.start();

    await pass(1_000);
    expect(await start).toEqual({
      status: "failed",
      problems: [
        {
          part: "account",
          error: new Error('Dawn: "account" took longer than 1000 ms.'),
        },
      ],
    });

    const end = app.dispose("1s");

    await pass(1_000);
    expect(await end).toEqual([
      {
        part: "account",
        error: new Error('Dawn: "account" did not end within 1s.'),
      },
    ]);
  });

  test("is late as well when it still says goodbye", async () => {
    const { base, pass } = createLab();
    const source = createSession({ status: "in", user: "ada" });

    const account = follow({
      source,
      id: readUser,
      each: () => ({}),
      left: hang,
    });

    const app = new Dawn({ ...base, parts: { account: { part: account } } });

    await app.start();
    source.set({ status: "out" });

    const end = app.dispose("1s");

    await pass(1_000);
    expect(await end).toEqual([
      {
        part: "account",
        error: new Error('Dawn: "account" did not end within 1s.'),
      },
    ]);
  });

  test("gives the last one 10 seconds, and then it is the next one's turn", async () => {
    const { base, said, pass } = createLab();

    const { source, account, errors } = inAnAccount(
      (user) =>
        new Dawn({
          ...base,
          parts: {
            inbox: {
              part: {
                start: () => said.push(`${user} up`),
                dispose: () => {
                  if (user === "ada") {
                    return hang();
                  }

                  return undefined;
                },
              },
            },
          },
        }),
    );

    const app = new Dawn({
      ...base,
      parts: { account: { part: account } },
    });

    const start = app.start();

    await pass(1);
    await start;
    source.set({ status: "in", user: "bob" });
    await pass(9_999);
    expect(said.at(-1)).toBe("ada up");
    await pass(1);
    expect(said.at(-1)).toBe("bob up");
    expect(errors).toEqual(['Error: Dawn: "inbox" did not end within 10s.']);
    await app.dispose();
  });
});
