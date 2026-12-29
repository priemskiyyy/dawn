import type { Duration } from "src/types/Duration";
import { createLab } from "src/utils/createLab.fixture";
import { Dawn } from "src/utils/Dawn";
import { describe, expect, test } from "vitest";

describe("the start", () => {
  test("goes in order where one needs another, at once where not, and down in the other order", async () => {
    const { base, takes, pass, said } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        perk: { part: takes("perk", 5), needs: ["session"] },
        silo: { part: takes("silo", 1) },
        session: { part: takes("session", 5), needs: ["silo"] },
        gloss: { part: takes("gloss", 25), needs: ["silo"] },
      },
    });

    const start = app.start();

    await pass(26);
    expect(await start).toEqual({ status: "ready", without: [] });
    expect(said).toEqual([
      "silo starts",
      "silo up",
      "session starts",
      "gloss starts",
      "session up",
      "perk starts",
      "perk up",
      "gloss up",
    ]);

    said.length = 0;
    expect(await app.dispose()).toEqual([]);
    expect(said).toHaveLength(4);
    expect(said.indexOf("perk down")).toBeLessThan(
      said.indexOf("session down"),
    );
    expect(said.at(-1)).toBe("silo down");
  });

  test("has everything up that needs no waiting before it comes back, so no splash flickers", async () => {
    const order: string[] = [];
    const seen: string[] = [];

    const app = new Dawn({
      parts: {
        a: { part: { start: () => order.push("a") } },
        c: { part: { start: () => order.push("c") }, needs: ["b"] },
        b: { part: { start: () => order.push("b") } },
        only: { provide: (children) => children },
      },
    });

    app.subscribe(() => {
      seen.push(app.now().status);
    });

    const start = app.start();

    expect(app.now()).toEqual({ status: "ready", without: [] });
    expect(order).toEqual(["a", "b", "c"]);
    expect(seen).toEqual(["ready"]);
    await start;
  });

  test("does not flicker either when a part asks for it from inside of its own start", async () => {
    const seen: string[] = [];
    const answers: Promise<unknown>[] = [];

    const app: Dawn = new Dawn({
      parts: {
        a: {
          part: {
            start: () => {
              answers.push(app.start());
            },
          },
        },
        b: {},
      },
    });

    app.subscribe(() => {
      seen.push(app.now().status);
    });

    await app.start();
    expect(seen).toEqual(["ready"]);
    expect(await Promise.all(answers)).toEqual([
      { status: "ready", without: [] },
    ]);
  });

  test("happens once, however often and from wherever somebody asks", async () => {
    let count = 0;
    const answers: string[] = [];

    const app: Dawn = new Dawn({
      parts: {
        a: {
          part: {
            start: async () => {
              count += 1;
              await Promise.resolve();
            },
          },
        },
        b: {
          part: {
            start: () => {
              app.start().then(
                ({ status }) => answers.push(status),
                () => answers.push("rejected"),
              );
            },
          },
        },
      },
    });

    await Promise.all([app.start(), app.start()]);
    await app.start();
    expect(count).toBe(1);
    expect(answers).toEqual(["ready"]);
  });

  test("says for what it waits, while it does", async () => {
    const { base, takes, pass } = createLab();
    const seen: unknown[] = [];

    const app = new Dawn({
      ...base,
      parts: {
        a: { part: takes("a", 5) },
        b: { part: takes("b", 9), needs: ["a"] },
        c: { part: takes("c", 2) },
      },
    });

    app.subscribe(() => {
      seen.push(app.now());
    });

    const start = app.start();

    await pass(20);
    await start;
    expect(seen).toEqual([
      { status: "starting", waiting: ["a", "b", "c"] },
      { status: "starting", waiting: ["a", "b"] },
      { status: "starting", waiting: ["b"] },
      { status: "ready", without: [] },
    ]);
  });
});

describe("a wrong list", () => {
  test("with a circle is told at once", () => {
    expect(
      () =>
        new Dawn({
          parts: {
            a: { needs: ["b"] },
            b: { needs: ["c"] },
            c: { needs: ["b"] },
          },
        }),
    ).toThrow(new Error('Dawn: "b" needs "c" needs "b". That is a circle.'));
  });

  test("with a name that is not there is told at once", () => {
    const needs: string[] = ["x"];

    expect(
      () => new Dawn<{ [name: string]: unknown }>({ parts: { a: { needs } } }),
    ).toThrow(new Error('Dawn: "a" needs "x", and there is no such part.'));
  });

  test("where something needed needs something optional is told at once", () => {
    expect(
      () =>
        new Dawn({
          parts: { flags: { optional: "1s" }, page: { needs: ["flags"] } },
        }),
    ).toThrow(
      new Error(
        'Dawn: "page" needs "flags", and "flags" is optional. Make both optional, or none.',
      ),
    );
  });

  test.each<Duration>(["-1s", "1e3s", "-0.5ms", "25d", "2147483648ms"])(
    "with the time %s is told at once",
    (optional) => {
      expect(() => new Dawn({ parts: { a: { optional } } })).toThrow(
        new RangeError(
          `Dawn: "${optional}" is no time. Write "2s", "12h" or "7d", at most 24 days.`,
        ),
      );
    },
  );

  test("the longest that a timer can wait is a time", () => {
    expect(
      () => new Dawn({ parts: { a: { within: "2147483647ms" } } }),
    ).not.toThrow();
  });
});

describe("whoever listens", () => {
  test("is not called for the others, nor after it left", async () => {
    const said: string[] = [];
    const app = new Dawn({ parts: { a: {} } });

    app.subscribe(() => {
      said.push("first");
      stop();
    });

    const stop = app.subscribe(() => {
      said.push("second");
    });

    await app.start();
    expect(said).toEqual(["first"]);
    await app.dispose();
    expect(said).toEqual(["first", "first"]);
  });

  test("hears of a change once, also when it leaves and comes back meanwhile", async () => {
    let count = 0;

    let stop = () => {};

    const listener = () => {
      count += 1;
      stop();

      // Or a mistake here would never end.
      if (count < 9) {
        stop = app.subscribe(listener);
      }
    };

    const app = new Dawn({ parts: { a: {} } });

    stop = app.subscribe(listener);
    await app.start();
    expect(count).toBe(1);
  });

  test("can be there twice, and leave once", async () => {
    let count = 0;

    const listener = () => {
      count += 1;
    };

    const app = new Dawn({ parts: { a: {} } });
    const stop = app.subscribe(listener);

    app.subscribe(listener);
    await app.start();
    expect(count).toBe(2);
    stop();
    await app.dispose();
    expect(count).toBe(3);
  });
});
