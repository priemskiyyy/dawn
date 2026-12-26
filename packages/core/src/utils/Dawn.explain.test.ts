import { createMockPart } from "src/testing/createMockPart";
import { waterfall } from "src/testing/waterfall";
import { createLab } from "src/utils/createLab.fixture";
import { Dawn } from "src/utils/Dawn";
import { hang } from "src/utils/hang.fixture";
import { namesBlocking } from "src/utils/namesBlocking.fixture";
import { describe, expect, test } from "vitest";

describe("where the time went", () => {
  test("is said for each part, and what the app waited for is marked", async () => {
    const { base, takes, pass } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        silo: { part: takes("silo", 20) },
        session: { part: takes("session", 160), needs: ["silo"] },
        gloss: { part: takes("gloss", 40), needs: ["silo"] },
        perk: { part: takes("perk", 20), needs: ["session"] },
        flags: { part: { start: hang }, optional: "50ms" },
        offers: {
          part: { start: hang },
          needs: ["session"],
          optional: "0s",
        },
        odd: {
          part: {
            start: () => {
              throw new Error("no");
            },
          },
          optional: "1s",
        },
      },
    });

    const start = app.start();

    await pass(500);
    await start;
    expect(namesBlocking(app)).toEqual(["silo", "session", "perk"]);
    expect(waterfall(app, 20)).toBe(
      [
        "silo    ██ 20 ms",
        "session   ████████████████ 160 ms",
        "gloss     ░░░░ 40 ms",
        "perk                      ██ 20 ms",
        "flags   ░░░░░░░░░░░░░░░░░░░░ still starting",
        "offers                    ░░ still starting",
        "odd     ░ 0 ms Error: no",
      ].join("\n"),
    );
    expect(app.explain()[1]).toEqual({
      part: "session",
      status: "up",
      needs: ["silo"],
      isOptional: false,
      from: 20,
      took: 160,
      isBlocking: true,
      why: null,
    });
  });

  test("names what is optional too, when the app waited for it", async () => {
    const { base, takes, pass } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        page: { part: takes("page", 5) },
        flags: { part: { start: hang }, optional: "50ms" },
      },
    });

    const start = app.start();

    await pass(60);
    await start;
    expect(namesBlocking(app)).toEqual(["flags"]);
  });

  test("never names one that nobody waited for, and names what it needs", async () => {
    const { base, takes, pass } = createLab();

    const alone = new Dawn({
      ...base,
      parts: { flags: { part: takes("flags", 30), optional: "0s" } },
    });

    const app = new Dawn({
      ...base,
      parts: {
        // Given up at the moment when "flags" begins.
        test: { part: takes("test", 5), needs: ["flags"], optional: "1s" },
        flags: { part: takes("flags", 90), needs: ["silo"], optional: "0s" },
        silo: { part: takes("silo", 20) },
      },
    });

    const starts = [alone.start(), app.start()];

    await pass(200);
    await Promise.all(starts);
    expect(namesBlocking(alone)).toEqual([]);
    expect(waterfall(alone, 3)).toBe("flags ░░░ 30 ms");
    expect(namesBlocking(app)).toEqual(["silo"]);
  });

  test("counts a part that needed a second try only from when it was up", async () => {
    const { base, takes, pass, ticks } = createLab();
    const content = createMockPart();

    const app = new Dawn({
      ...base,
      parts: {
        content: { part: content },
        page: { part: takes("page", 5) },
      },
    });

    const first = app.start();

    content.fail();
    await pass(10);
    await first;
    expect(namesBlocking(app)).toEqual([]);

    const second = app.start();

    // While the second try runs, the first one says nothing any more.
    expect(app.explain()[0]).toMatchObject({ from: 10, took: null });
    await pass(10);
    content.up();
    await ticks();
    await second;
    expect(namesBlocking(app)).toEqual(["content"]);
    // Since somebody asked for the first time, and not since the second try.
    expect(app.explain()[0]).toMatchObject({ from: 10, took: 10 });
  });

  test("marks nothing before the app is ready, and nothing that came later", async () => {
    const { base, takes, pass } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        page: { part: takes("page", 5) },
        flags: { part: takes("flags", 90), optional: "0s" },
        test: { part: takes("test", 5), needs: ["flags"], optional: "0s" },
      },
    });

    expect(app.explain()[2]).toEqual({
      part: "test",
      status: "waits",
      needs: ["flags"],
      isOptional: true,
      from: null,
      took: null,
      isBlocking: false,
      why: "waits for flags",
    });

    const start = app.start();

    await pass(4);
    expect(namesBlocking(app)).toEqual([]);
    await pass(200);
    await start;
    expect(namesBlocking(app)).toEqual(["page"]);
    expect(waterfall(app, 10)).toBe(
      ["page  █ 5 ms", "flags ░░░░░░░░░ 90 ms", "test           ░ 5 ms"].join(
        "\n",
      ),
    );
  });

  test("marks nothing of an app that ended before it was ready", async () => {
    const { base, takes, pass } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        silo: { part: {} },
        session: { part: takes("session", 20) },
        page: { part: {}, needs: ["silo", "session"] },
      },
    });

    const start = app.start();

    await pass(10);

    const end = app.dispose();

    await pass(20);
    await end;
    await start;
    expect(app.explain().map(({ status }) => status)).toEqual([
      "ended",
      "ended",
      "waits",
    ]);
    expect(namesBlocking(app)).toEqual([]);
  });

  test("says of nobody who ended that they wait for somebody else who did", async () => {
    const app = new Dawn({ parts: { a: {}, b: { needs: ["a"] } } });

    await app.start();
    await app.dispose();
    expect(app.explain().map(({ why }) => why)).toEqual([null, null]);
  });

  test("is drawn also for a part that took none", async () => {
    const { base } = createLab();
    const app = new Dawn({ ...base, parts: { a: {} } });

    await app.start();
    expect(waterfall(app)).toBe("a █ 0 ms");
  });

  test("is empty for an app without parts, and says what waits", () => {
    expect(waterfall(new Dawn({ parts: {} }))).toBe("");
    expect(waterfall(new Dawn({ parts: { a: {}, b: { needs: ["a"] } } }))).toBe(
      "a  \nb  waits for a",
    );
  });

  test("says of nobody that the app waited for them when it ended before it was ready", async () => {
    const { base, takes, pass } = createLab();

    const app = new Dawn({
      ...base,
      parts: { content: { part: takes("content", 20) } },
    });

    const start = app.start();

    await pass(10);

    const end = app.dispose();

    await pass(10);
    await start;
    await end;
    expect(app.explain()).toEqual([
      expect.objectContaining({ status: "ended", took: 20, isBlocking: false }),
    ]);
  });
});
