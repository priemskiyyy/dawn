import { createLab } from "src/utils/createLab.fixture";
import { createSession } from "src/utils/createSession.fixture";
import { Dawn } from "src/utils/Dawn";
import { follow } from "src/utils/follow";
import { hang } from "src/utils/hang.fixture";
import { readUser } from "src/utils/readUser.fixture";
import { describe, expect, test } from "vitest";

const tellAll = (problems: { part: string; error: unknown }[]) =>
  problems.map(({ part, error }) => `${part}: ${String(error)}`);

describe("a start that is not over when the app ends", () => {
  test("is waited for no longer when it had its time, also when the app went on without it", async () => {
    const { base, takes, pass, said, errors, waiting } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 1) },
        cache: { part: { start: hang }, needs: ["db"], optional: "100ms" },
        flags: { part: { start: hang }, needs: ["db"], optional: "0s" },
      },
    });

    const start = app.start();

    await pass(10_001);
    expect((await start).status).toBe("ready");

    const end = app.dispose("25s");

    expect(said).toEqual(["db starts", "db up", "db down"]);
    expect(tellAll(await end)).toEqual([
      'flags: Error: Dawn: "flags" did not end, because its start is not over.',
      'cache: Error: Dawn: "cache" did not end, because its start is not over.',
    ]);
    expect(errors).toEqual([
      'flags dispose: Error: Dawn: "flags" did not end, because its start is not over.',
      'cache dispose: Error: Dawn: "cache" did not end, because its start is not over.',
    ]);
    expect(waiting()).toBe(0);
  });

  test("has the rest of its time, and what it needs stays until then", async () => {
    const { base, takes, pass, said, waiting } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        disk: { part: takes("disk", 1) },
        flags: { part: takes("flags", 3_000), needs: ["disk"], optional: "0s" },
      },
    });

    const start = app.start();

    await pass(1_000);
    await start;

    const end = app.dispose("25s");

    await pass(1_999);
    expect(said).not.toContain("disk down");
    await pass(2);
    expect(said.slice(-3)).toEqual(["flags up", "flags down", "disk down"]);
    expect(await end).toEqual([]);
    expect(waiting()).toBe(0);
  });

  test("holds the end only until its `within`", async () => {
    const { base, takes, pass, said, waiting } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        disk: { part: takes("disk", 1) },
        session: { part: { start: hang }, needs: ["disk"], within: "2s" },
      },
    });

    const start = app.start();

    await pass(501);

    const end = app.dispose("25s");

    await pass(1_499);
    expect(said).not.toContain("disk down");
    await pass(1);
    expect(said.at(-1)).toBe("disk down");
    expect(tellAll(await end)).toEqual([
      'session: Error: Dawn: "session" did not end, because its start is not over.',
    ]);
    expect(await start).toEqual({ status: "ended" });
    expect(waiting()).toBe(0);
  });

  test("has its time again when it was asked again", async () => {
    const { base, takes, pass, said } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        disk: { part: takes("disk", 0) },
        session: { part: { start: hang }, needs: ["disk"], within: "2s" },
      },
    });

    const first = app.start();

    await pass(2_000);
    expect((await first).status).toBe("failed");

    const second = app.start();

    await pass(500);

    const end = app.dispose("25s");

    await pass(1_499);
    expect(said).not.toContain("disk down");
    await pass(1);
    expect(said.at(-1)).toBe("disk down");
    expect(await end).toHaveLength(1);
    await second;
  });

  test("is named as what it is when the app has less time than that", async () => {
    const { base, takes, pass, waiting } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        disk: { part: takes("disk", 0) },
        session: { part: { start: hang }, needs: ["disk"] },
      },
    });

    const start = app.start();

    await pass(1);

    const end = app.dispose("3s");

    await pass(3_000);
    expect(tellAll(await end)).toEqual([
      'session: Error: Dawn: "session" did not end, because its start is not over.',
      'disk: Error: Dawn: "disk" did not end within 3s, waiting for "session".',
    ]);
    await start;
    expect(waiting()).toBe(0);
  });
});

describe("a part with a time of its own for the end", () => {
  test("holds nobody any longer than that, and what it needs still ends well", async () => {
    const { base, takes, pass, said, errors, waiting } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 1, 20) },
        metrics: { part: takes("metrics", 1, 20), needs: ["db"] },
        jobs: {
          part: { dispose: hang },
          needs: ["metrics"],
          endsWithin: "5s",
        },
      },
    });

    const start = app.start();

    await pass(5);
    await start;

    const end = app.dispose("25s");

    await pass(4_999);
    expect(said.slice(-1)).toEqual(["metrics up"]);
    await pass(41);
    expect(said.slice(-2)).toEqual(["metrics down", "db down"]);
    expect(tellAll(await end)).toEqual([
      'jobs: Error: Dawn: "jobs" did not end within 5s.',
    ]);
    expect(errors).toEqual([
      'jobs dispose: Error: Dawn: "jobs" did not end within 5s.',
    ]);
    expect(waiting()).toBe(0);
  });

  test("leaves no timer behind when it ends in time, and none begins when it takes none", async () => {
    const { base, takes, pass, waiting } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        slow: { part: takes("slow", 0, 20), endsWithin: "5s" },
        quick: { part: { dispose: () => {} }, endsWithin: "5s" },
      },
    });

    const start = app.start();

    await pass(1);
    await start;

    const end = app.dispose();

    await pass(20);
    expect(await end).toEqual([]);
    expect(waiting()).toBe(0);
  });

  test("hands it on to whoever hangs in a Dawn inside", async () => {
    const { base, takes, pass, said } = createLab();

    const inner = new Dawn({
      clock: base.clock,
      parts: {
        cart: { part: takes("cart", 0) },
        feed: { part: { dispose: hang }, needs: ["cart"] },
      },
    });

    const app = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 0) },
        shop: { part: inner, needs: ["db"], endsWithin: "5s" },
      },
    });

    const start = app.start();

    await pass(1);
    await start;

    const end = app.dispose("25s");

    await pass(5_000);
    expect(said.slice(-2)).toEqual(["cart down", "db down"]);
    expect(tellAll(await end)).toEqual([
      'shop: Error: Dawn: "shop" did not end within 5s, waiting for "feed".',
    ]);
  });

  test("has it also when somebody ended it before, and gave it more", async () => {
    const { base, takes, pass, said } = createLab();

    const inner = new Dawn({
      clock: base.clock,
      parts: {
        cart: { part: takes("cart", 0) },
        feed: { part: { dispose: hang }, needs: ["cart"] },
      },
    });

    const app = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 0) },
        shop: { part: inner, needs: ["db"], endsWithin: "2s" },
      },
    });

    const start = app.start();

    await pass(1);
    await start;

    const early = inner.dispose("1m");
    const end = app.dispose("25s");

    await pass(2_000);
    expect(said.slice(-2)).toEqual(["cart down", "db down"]);
    expect(await end).toHaveLength(1);
    expect(await early).toHaveLength(2);
  });

  test.each([
    ["whose start hangs", { start: hang }, () => {}, " within 200ms"],
    ["whose end hangs", { dispose: hang }, () => {}, " within 200ms"],
    ["that is cleaned up for ever", {}, hang, " within 200ms"],
  ])("holds nobody up with an account %s", async (_, mine, left, why) => {
    const { base, takes, pass, said, waiting } = createLab();
    const source = createSession({ status: "in", user: "ada" });

    const account = follow({
      source,
      id: readUser,
      each: () => mine,
      left,
    });

    const app = new Dawn({
      ...base,
      parts: {
        disk: { part: takes("disk", 0) },
        account: {
          part: account,
          needs: ["disk"],
          optional: "0s",
          endsWithin: "200ms",
        },
      },
    });

    const start = app.start();

    await pass(1);
    await start;

    if (left === hang) {
      source.set({ status: "out" });
    }

    const end = app.dispose("25s");

    await pass(199);
    expect(said).not.toContain("disk down");
    await pass(1);
    expect(said.at(-1)).toBe("disk down");
    expect(tellAll(await end)).toEqual([
      `account: Error: Dawn: "account" did not end${why}.`,
    ]);
    expect(waiting()).toBe(0);
  });

  test("holds nobody up with an account that is told to go in the middle of its start", async () => {
    const { base, takes, pass, said, waiting } = createLab();

    const account = follow({
      source: createSession({ status: "in", user: "ada" }),
      id: readUser,
      each: () => ({ ...takes("push", 50), dispose: hang }),
    });

    const app = new Dawn({
      ...base,
      parts: {
        disk: { part: takes("disk", 0) },
        account: { part: account, needs: ["disk"], endsWithin: "200ms" },
      },
    });

    const start = app.start();

    await pass(10);

    const end = app.dispose("25s");

    await pass(199);
    expect(said).toEqual(["disk starts", "disk up", "push starts", "push up"]);
    await pass(1);
    expect(said.at(-1)).toBe("disk down");
    expect(tellAll(await end)).toEqual([
      'account: Error: Dawn: "account" did not end within 200ms.',
    ]);
    expect(waiting()).toBe(0);
    await start;
  });

  test("is heard once, and holds nothing open, when the app has less time than that", async () => {
    const { base, takes, pass, errors, waiting } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        db: { part: { dispose: hang }, endsWithin: "4s" },
        jobs: { part: { dispose: hang }, needs: ["db"], endsWithin: "4s" },
        http: { part: takes("http", 0), needs: ["jobs"] },
      },
    });

    const start = app.start();

    await pass(1);
    await start;

    const end = app.dispose("200ms");

    await pass(200);
    expect(await end).toHaveLength(2);
    expect(waiting()).toBe(0);
    await pass(10_000);
    expect(errors).toHaveLength(2);
  });

  test("is heard once more when it breaks after that", async () => {
    const { base, pass, errors } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        file: {
          part: {
            dispose: () =>
              new Promise((_, reject) => {
                base.clock.after(300, () => {
                  reject(new Error("the file is gone"));
                });
              }),
          },
          endsWithin: "200ms",
        },
      },
    });

    await app.start();

    const end = app.dispose();

    await pass(200);
    expect(await end).toHaveLength(1);
    await pass(100);
    expect(errors).toEqual([
      'file dispose: Error: Dawn: "file" did not end within 200ms.',
      "file dispose: Error: the file is gone",
    ]);
  });

  test("needs a time that is one", () => {
    expect(
      () => new Dawn({ parts: { jobs: { part: {}, endsWithin: "-5s" } } }),
    ).toThrow('Dawn: "-5s" is no time.');
  });
});

describe("whoever is late at the end", () => {
  test("is not somebody in a Dawn inside that only waited for others outside", async () => {
    const { base, pass, errors } = createLab();
    const heard: string[] = [];

    const shop = new Dawn({
      clock: base.clock,
      parts: {
        cart: { part: { dispose: hang } },
        feed: { part: { dispose: hang }, needs: ["cart"] },
      },
      onError: ({ error }) => heard.push(String(error)),
    });

    const app = new Dawn({
      ...base,
      parts: {
        shop: { part: shop },
        jobs: { part: { dispose: hang }, needs: ["shop"] },
      },
    });

    await app.start();

    const end = app.dispose("1s");

    await pass(1_000);
    expect(tellAll(await end)).toEqual([
      'jobs: Error: Dawn: "jobs" did not end within 1s.',
      'shop: Error: Dawn: "shop" did not end within 1s, waiting for "jobs".',
    ]);
    expect(heard).toEqual([
      'Error: Dawn: "feed" did not end within 1s, waiting for "jobs".',
      'Error: Dawn: "cart" did not end within 1s, waiting for "feed".',
    ]);
    expect(errors).toContain(
      'shop dispose: Error: Dawn: "feed" did not end within 1s, waiting for "jobs".',
    );
  });

  test("is named, and so is whom the others only waited for", async () => {
    const { base, takes, pass } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 0) },
        metrics: { part: takes("metrics", 0), needs: ["db"] },
        jobs: { part: { dispose: hang }, needs: ["metrics", "db"] },
      },
    });

    const outer = new Dawn({ ...base, parts: { shop: { part: app } } });

    const start = outer.start();

    await pass(1);
    await start;

    const end = outer.dispose("2s");

    await pass(2_000);
    // Only who hangs, because the others are no news.
    expect(tellAll(await end)).toEqual([
      'shop: Error: Dawn: "shop" did not end within 2s, waiting for "jobs".',
    ]);
    expect(tellAll(await app.dispose())).toEqual([
      'jobs: Error: Dawn: "jobs" did not end within 2s.',
      'metrics: Error: Dawn: "metrics" did not end within 2s, waiting for "jobs".',
      'db: Error: Dawn: "db" did not end within 2s, waiting for "jobs" and "metrics".',
    ]);
  });
});
