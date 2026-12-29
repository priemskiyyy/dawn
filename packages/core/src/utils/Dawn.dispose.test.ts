import { createMockPart } from "src/testing/createMockPart";
import { createLab } from "src/utils/createLab.fixture";
import { Dawn } from "src/utils/Dawn";
import { hang } from "src/utils/hang.fixture";
import { describe, expect, test, vi } from "vitest";

describe("the end", () => {
  test("goes on when one breaks, and waits no longer than asked", async () => {
    const { base, takes, pass, said, errors } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 1) },
        jobs: { part: { dispose: hang }, needs: ["db"] },
        mail: {
          part: {
            dispose: () => {
              throw new Error("x");
            },
          },
          needs: ["db"],
        },
        http: { part: takes("http", 1, 20), needs: ["jobs", "mail"] },
      },
    });

    const start = app.start();

    await pass(5);
    await start;

    const end = app.dispose("1s");

    expect(app.now()).toEqual({ status: "ended" });
    expect(app.dispose()).toBe(end);
    await pass(999);
    expect(said).not.toContain("db down");
    await pass(1);
    expect(
      (await end).map(({ part, error }) => `${part} ${String(error)}`),
    ).toEqual([
      "mail Error: x",
      'jobs Error: Dawn: "jobs" did not end within 1s.',
      'db Error: Dawn: "db" did not end within 1s, waiting for "jobs".',
    ]);
    expect(said.slice(-2)).toEqual(["http down", "db down"]);
    expect(errors).toEqual([
      "mail dispose: Error: x",
      'jobs dispose: Error: Dawn: "jobs" did not end within 1s.',
      'db dispose: Error: Dawn: "db" did not end within 1s, waiting for "jobs".',
    ]);
    expect(await app.start()).toEqual({ status: "ended" });
  });

  test("tells a part to go only once, also when its time is over", async () => {
    const { base, pass } = createLab();
    const dispose = vi.fn(hang);
    const app = new Dawn({ ...base, parts: { jobs: { part: { dispose } } } });

    await app.start();

    const end = app.dispose("1s");

    await pass(1_000);
    expect(await end).toHaveLength(1);
    expect(dispose).toHaveBeenCalledOnce();
  });

  test("is over at once when it takes no time, and what is needed goes last", async () => {
    const { base, takes, pass, said } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        db: { part: takes("db", 1) },
        http: { part: takes("http", 1), needs: ["db"] },
        name: { part: takes("name", 1) },
      },
    });

    const start = app.start();

    await pass(5);
    await start;
    said.length = 0;

    const end = app.dispose();

    expect(said).toEqual(["name down", "http down", "db down"]);
    expect(await end).toEqual([]);
  });

  test("has begun for a part that asks what the app is, or ends it once more", async () => {
    const seen: unknown[] = [];
    const ends: Promise<unknown>[] = [];

    const app: Dawn = new Dawn({
      parts: {
        a: {
          part: {
            dispose: () => {
              seen.push(app.now());
              ends.push(app.dispose());
            },
          },
        },
      },
    });

    await app.start();
    expect(await app.dispose()).toEqual([]);
    expect(seen).toEqual([{ status: "ended" }]);
    expect(await Promise.all(ends)).toEqual([[]]);
  });

  test("while it starts takes down what still comes up, and begins nothing new", async () => {
    const { base, takes, pass, said } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        a: { part: takes("a", 10) },
        b: { part: takes("b", 1), needs: ["a"] },
      },
    });

    const start = app.start();

    await pass(5);

    const end = app.dispose();

    await pass(10);
    expect(await end).toEqual([]);
    expect(await start).toEqual({ status: "ended" });
    expect(said).toEqual(["a starts", "a up", "a down"]);
  });

  test("asked for by a part that starts, begins nothing after it", async () => {
    const { base, takes, said } = createLab();
    const ends: Promise<unknown>[] = [];

    const app: Dawn = new Dawn({
      ...base,
      parts: {
        a: {
          part: {
            start: () => {
              ends.push(app.dispose());
            },
            dispose: () => said.push("a down"),
          },
        },
        b: { part: takes("b", 1) },
      },
    });

    expect(await app.start()).toEqual({ status: "ended" });
    expect(await Promise.all(ends)).toEqual([[]]);
    expect(said).toEqual(["a down"]);
  });

  test("takes down one that hung and comes up much later", async () => {
    const { base, pass, ticks, waiting } = createLab();
    const slow = createMockPart();
    const late = createMockPart();

    const app = new Dawn({
      ...base,
      parts: { slow: { part: slow }, late: { part: late, within: "10ms" } },
    });

    const start = app.start();

    await pass(10);
    expect((await start).status).toBe("failed");

    const end = app.dispose("1s");

    // The end, and the start that is not over.
    expect(waiting()).toBe(2);
    await pass(5);
    late.up();
    await ticks();
    expect(late.disposes).toBe(1);
    await pass(1_000);
    expect((await end).map(({ part }) => part)).toEqual(["slow"]);
    // Nobody ends what is not up.
    expect(slow.disposes).toBe(0);
    slow.up();
    await ticks();
    expect([slow.disposes, late.disposes]).toEqual([1, 1]);
  });

  test("has said everything when it is over, also when one breaks much later", async () => {
    const { base, pass, ticks, errors } = createLab();

    let fail = (_error: Error) => {};

    const app = new Dawn({
      ...base,
      parts: {
        a: {
          part: {
            dispose: () =>
              new Promise<void>((_down, reject) => {
                fail = reject;
              }),
          },
        },
      },
    });

    await app.start();

    const end = app.dispose("1s");

    await pass(1_000);

    const problems = await end;

    fail(new Error("late"));
    await ticks();
    expect(problems).toHaveLength(1);
    expect(errors).toEqual([
      'a dispose: Error: Dawn: "a" did not end within 1s.',
      "a dispose: Error: late",
    ]);
  });

  test("does not wait for an old attempt that hangs", async () => {
    const { base, pass, ticks } = createLab();
    const attempts: (() => void)[] = [];

    const app = new Dawn({
      ...base,
      parts: {
        a: {
          part: {
            start: () =>
              new Promise<void>((up) => {
                attempts.push(up);
              }),
          },
          within: "1s",
        },
      },
    });

    const first = app.start();

    await pass(1_000);
    await first;

    const second = app.start();
    const end = app.dispose("1h");

    attempts[1]?.();
    await ticks();
    expect(await end).toEqual([]);
    expect(await second).toEqual({ status: "ended" });
  });

  test("of an app that never started ends nothing, and leaves no timer behind", async () => {
    const { base, waiting } = createLab();
    const never = createMockPart();
    const app = new Dawn({ ...base, parts: { a: { part: never } } });

    expect(await app.dispose()).toEqual([]);
    expect(never.disposes).toBe(0);
    expect(waiting()).toBe(0);

    const other = new Dawn({
      ...base,
      parts: {
        a: { part: {} },
        b: { part: { start: async () => {} }, optional: "1s" },
      },
    });

    await other.start();
    expect(waiting()).toBe(0);
  });

  test("is told to whoever then starts the app once more, and nothing starts", async () => {
    const db = createMockPart();
    const app = new Dawn({ parts: { db: { part: db } } });
    const answers: Promise<unknown>[] = [];

    app.subscribe(() => {
      answers.push(app.start());
    });

    await app.dispose();
    expect(await Promise.all(answers)).toEqual([{ status: "ended" }]);
    expect(db.starts).toBe(0);
  });

  test("is told before anything goes down", async () => {
    const app: Dawn = new Dawn({
      parts: {
        a: {
          part: {
            dispose: () => {
              expect(app.now()).toEqual({ status: "ended" });
            },
          },
        },
      },
    });

    await app.start();
    expect(await app.dispose()).toEqual([]);
    expect(app.explain()[0]?.status).toBe("ended");
  });

  test("with a time that is none leaves the app as it is", async () => {
    const part = createMockPart();
    const app = new Dawn({ parts: { a: { part } } });
    const start = app.start();

    part.up();
    await start;
    expect(() => app.dispose("-1s")).toThrow(RangeError);
    expect(app.now().status).toBe("ready");
    await app.dispose();
    expect(part.disposes).toBe(1);
  });
});

describe("a listener that breaks", () => {
  test("stops neither the app nor the others", async () => {
    const complained = vi.spyOn(console, "error").mockReturnValue();
    const seen: string[] = [];
    const app = new Dawn({ parts: { a: {} } });

    app.subscribe(() => {
      throw new Error("listener");
    });

    app.subscribe(() => {
      seen.push(app.now().status);
    });

    expect((await app.start()).status).toBe("ready");
    expect(await app.dispose()).toEqual([]);
    expect(seen).toEqual(["ready", "ended"]);
    expect(complained).toHaveBeenCalledTimes(2);
  });
});
