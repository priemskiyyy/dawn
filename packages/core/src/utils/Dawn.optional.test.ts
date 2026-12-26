import { createMockPart } from "src/testing/createMockPart";
import { createLab } from "src/utils/createLab.fixture";
import { Dawn } from "src/utils/Dawn";
import { hang } from "src/utils/hang.fixture";
import { describe, expect, test } from "vitest";

const breaks = () => {
  throw new Error("no");
};

describe("what is optional", () => {
  test("is waited for as long as you say, and may come later", async () => {
    const { base, takes, pass, errors } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        page: { part: takes("page", 10) },
        flags: { part: takes("flags", 300), optional: "100ms" },
        test: { part: takes("test", 5), needs: ["flags"], optional: "1s" },
        push: { part: takes("push", 50), optional: "0ms" },
        odd: { part: { start: breaks }, optional: "1s" },
      },
    });

    const start = app.start();

    await pass(99);
    expect(app.now()).toEqual({
      status: "starting",
      waiting: ["flags", "test"],
    });
    await pass(1);
    expect(await start).toEqual({
      status: "ready",
      without: ["flags", "test", "odd"],
    });
    expect(app.explain().find(({ part }) => part === "test")).toMatchObject({
      status: "waits",
      why: "waits for flags",
    });
    await pass(200);
    expect(app.now()).toEqual({ status: "ready", without: ["test", "odd"] });
    await pass(5);
    expect(app.now()).toEqual({ status: "ready", without: ["odd"] });
    expect(errors).toEqual(["odd start: Error: no"]);
  });

  test("is not waited for at all with zero", async () => {
    const app = new Dawn({
      parts: { push: { part: { start: hang }, optional: "0s" } },
    });

    const start = app.start();

    expect(app.now()).toEqual({ status: "ready", without: ["push"] });
    await start;
    await app.dispose("0ms");
  });

  test("never brings the splash back when it is tried again", async () => {
    const { base, ticks, pass, waiting } = createLab();
    const flags = createMockPart();
    const seen: string[] = [];

    const app = new Dawn({
      ...base,
      parts: { flags: { part: flags, optional: "1s" } },
    });

    const start = app.start();

    flags.fail();
    await ticks();
    await start;

    app.subscribe(() => {
      seen.push(app.now().status);
    });

    expect(await app.start()).toEqual({ status: "ready", without: ["flags"] });
    expect(flags.starts).toBe(2);
    expect(waiting()).toBe(0);
    await pass(2_000);
    flags.up();
    await ticks();
    expect(app.now()).toEqual({ status: "ready", without: [] });
    expect(seen).toEqual(["ready"]);
  });

  test("is not waited for by whoever needs it, once it is given up", async () => {
    const { base, takes, pass } = createLab();

    const app = new Dawn({
      ...base,
      parts: {
        last: { part: takes("last", 1), needs: ["test"], optional: "1h" },
        test: { part: takes("test", 1), needs: ["flags"], optional: "1h" },
        flags: { part: { start: hang }, optional: "1s" },
      },
    });

    const start = app.start();

    await pass(1_000);
    expect(await start).toEqual({
      status: "ready",
      without: ["last", "test", "flags"],
    });
  });
});
