import { createMockPart } from "src/testing/createMockPart";
import { createLab } from "src/utils/createLab.fixture";
import { Dawn } from "src/utils/Dawn";
import { afterEach, describe, expect, test, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("what fails", () => {
  test("is named at once, also while something else hangs, and a retry starts only what is not up", async () => {
    const { base, ticks } = createLab();
    const silo = createMockPart();
    const content = createMockPart();
    const page = createMockPart();
    const slow = createMockPart();
    const offline = new Error("offline");

    const app = new Dawn({
      ...base,
      parts: {
        silo: { part: silo },
        content: { part: content, needs: ["silo"] },
        page: { part: page, needs: ["content"] },
        slow: { part: slow },
      },
    });

    const start = app.start();

    silo.up();
    await ticks();
    content.fail(offline);
    await ticks();
    expect(await start).toEqual({
      status: "failed",
      problems: [{ part: "content", error: offline }],
    });

    const again = app.start();

    expect(app.now()).toEqual({
      status: "starting",
      waiting: ["content", "page", "slow"],
    });
    content.up();
    await ticks();
    page.up();
    slow.up();
    await ticks();
    expect((await again).status).toBe("ready");
    expect([silo, content, page, slow].map(({ starts }) => starts)).toEqual([
      1, 2, 1, 1,
    ]);
  });

  test("is told again when a retry fails too", async () => {
    const { base, ticks } = createLab();
    const content = createMockPart();
    const app = new Dawn({ ...base, parts: { content: { part: content } } });
    let count = 0;

    app.subscribe(() => {
      if (app.now().status === "failed") {
        count += 1;
      }
    });

    for (let round = 0; round < 3; round += 1) {
      const start = app.start();

      content.fail();
      await ticks();
      expect((await start).status).toBe("failed");
    }

    expect(count).toBe(3);
  });

  test("is told again when a retry throws the same error at once", async () => {
    const same = new Error("same");
    const seen: string[] = [];

    const app = new Dawn({
      parts: {
        a: {
          part: {
            start: () => {
              throw same;
            },
          },
        },
      },
    });

    app.subscribe(() => {
      seen.push(app.now().status);
    });

    const problems = [{ part: "a", error: same }];

    expect(await app.start()).toEqual({ status: "failed", problems });
    expect(await app.start()).toEqual({ status: "failed", problems });
    expect(seen).toEqual(["failed", "failed"]);
  });

  test("is not tried again by a second start while the app still starts", async () => {
    const { base, ticks } = createLab();
    const page = createMockPart();
    let count = 0;

    const app = new Dawn({
      ...base,
      parts: {
        odd: {
          part: {
            start: () => {
              count += 1;
              throw new Error("no");
            },
          },
          optional: "1s",
        },
        page: { part: page },
      },
    });

    const starts = [app.start(), app.start()];

    expect(count).toBe(1);
    expect(app.now()).toEqual({ status: "starting", waiting: ["page"] });
    page.up();
    await ticks();
    expect(await Promise.all(starts)).toEqual([
      { status: "ready", without: ["odd"] },
      { status: "ready", without: ["odd"] },
    ]);
  });

  test("by hanging is given 10 seconds, and still helps when it comes too late", async () => {
    const { base, pass, ticks, errors } = createLab();
    const content = createMockPart();
    const page = createMockPart();

    const app = new Dawn({
      ...base,
      parts: {
        content: { part: content },
        page: { part: page, needs: ["content"], within: "1s" },
      },
    });

    const start = app.start();

    await pass(9_999);
    expect(app.now().status).toBe("starting");
    await pass(1);
    expect((await start).status).toBe("failed");
    expect(errors).toEqual([
      'content start: Error: Dawn: "content" took longer than 10000 ms.',
    ]);
    content.up();
    await ticks();
    expect(app.now()).toEqual({ status: "starting", waiting: ["page"] });
    page.up();
    await ticks();
    expect(app.now().status).toBe("ready");
  });

  test("by not being there at once is not left out, when it is needed and has no time at all", async () => {
    const { base, pass } = createLab();
    const content = createMockPart();

    const app = new Dawn({
      ...base,
      parts: { content: { part: content, within: "0ms" } },
    });

    const start = app.start();

    await pass(0);
    expect((await start).status).toBe("failed");
  });

  test("late in an old attempt does not spoil the new one", async () => {
    const { base, pass, ticks } = createLab();
    const attempts: { up: () => void; fail: (error: Error) => void }[] = [];

    const app = new Dawn({
      ...base,
      parts: {
        a: {
          part: {
            start: () =>
              new Promise<void>((up, fail) => {
                attempts.push({ up, fail });
              }),
          },
          within: "1s",
        },
      },
    });

    const first = app.start();

    await pass(1_000);
    expect((await first).status).toBe("failed");

    const second = app.start();

    attempts[0]?.fail(new Error("old"));
    await ticks();
    expect(app.now().status).toBe("starting");
    attempts[1]?.up();
    await ticks();
    expect(await second).toEqual({ status: "ready", without: [] });
  });

  test("late in a new attempt does not matter when the old one came up", async () => {
    const { base, pass, ticks, errors } = createLab();
    const attempts: { up: () => void; fail: (error: Error) => void }[] = [];

    const app = new Dawn({
      ...base,
      parts: {
        a: {
          part: {
            start: () =>
              new Promise<void>((up, fail) => {
                attempts.push({ up, fail });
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

    attempts[0]?.up();
    await ticks();
    expect(await second).toEqual({ status: "ready", without: [] });
    attempts[1]?.fail(new Error("new"));
    await ticks();
    await pass(1_000);
    expect(app.now()).toEqual({ status: "ready", without: [] });
    expect(errors).toHaveLength(1);
  });

  test("in time counts once, when the old attempt and the new one both come up", async () => {
    const { base, pass, ticks, said, takes } = createLab();
    const ups: (() => void)[] = [];

    const app = new Dawn({
      ...base,
      parts: {
        a: {
          part: {
            start: () =>
              new Promise<void>((up) => {
                ups.push(up);
              }),
            dispose: () => said.push("a down"),
          },
          within: "1s",
        },
        b: { part: takes("b", 0), needs: ["a"] },
      },
    });

    const first = app.start();

    await pass(1_000);
    await first;

    const second = app.start();

    ups[1]?.();
    await pass(1);
    expect(await second).toEqual({ status: "ready", without: [] });
    ups[0]?.();
    await ticks();
    expect(app.now()).toEqual({ status: "ready", without: [] });
    await app.dispose();
    expect(said).toEqual(["b starts", "b up", "b down", "a down"]);
  });

  test("and comes up when the app ended already is not ended a second time", async () => {
    const { base, pass, ticks } = createLab();
    const ups: (() => void)[] = [];
    let downs = 0;

    const app = new Dawn({
      ...base,
      parts: {
        a: {
          part: {
            start: () =>
              new Promise<void>((up) => {
                ups.push(up);
              }),
            dispose: () => {
              downs += 1;
            },
          },
          within: "1s",
        },
      },
    });

    const first = app.start();

    await pass(1_000);
    await first;

    const second = app.start();

    ups[1]?.();
    await second;
    await app.dispose();
    ups[0]?.();
    await ticks();
    expect(downs).toBe(1);
    expect(app.explain()[0]?.status).toBe("ended");
  });

  test("with an error that has no JSON is passed on as it is, and a reporter that breaks does not matter", async () => {
    const round = new Error("round");

    round.cause = round;

    const complained = vi.spyOn(console, "error").mockReturnValue();

    const app = new Dawn({
      parts: {
        a: {
          part: {
            start: () => {
              throw round;
            },
          },
        },
      },
      onError: () => {
        throw new Error("reporter");
      },
    });

    const now = await app.start();

    expect(now.status === "failed" && now.problems[0]?.error === round).toBe(
      true,
    );
    expect(complained).toHaveBeenCalledOnce();
  });

  test("with something that has no text is still explained", async () => {
    const app = new Dawn({
      parts: {
        a: {
          part: { start: () => Promise.reject(Object.create(null)) },
          optional: "1s",
        },
      },
    });

    await app.start();
    expect(app.explain()[0]?.why).toBe("an error without a text");
  });
});
