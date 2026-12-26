import { Dawn } from "src/utils/Dawn";
import { describe, expect, test } from "vitest";

const createApp = () =>
  new Dawn({
    parts: {
      theme: { provide: (children) => `<theme>${String(children)}</theme>` },
      perk: {
        part: { name: "real" },
        needs: ["silo"],
        provide: (children, perk) =>
          `<perk ${perk.name}>${String(children)}</perk>`,
      },
      silo: {
        part: {},
        provide: (children) => `<silo>${String(children)}</silo>`,
      },
      jobs: { part: {} },
    },
  });

describe("the providers", () => {
  test("stand in your order, and what is needed further outside", () => {
    expect(createApp().provide("x")).toBe(
      "<theme><silo><perk real>x</perk></silo></theme>",
    );
  });

  test("get the stand-in", () => {
    expect(
      createApp()
        .with({ perk: { name: "mock" } })
        .provide("x"),
    ).toBe("<theme><silo><perk mock>x</perk></silo></theme>");
  });
});

describe("an app with stand-ins", () => {
  test("shares nothing with the one it comes from", async () => {
    const app = createApp();
    const other = app.with({});

    await app.start();
    await app.dispose();
    expect(other.now()).toEqual({ status: "idle" });
    expect((await other.start()).status).toBe("ready");
    expect(app.now()).toEqual({ status: "ended" });
  });

  test("keeps everything else that is said about the part", () => {
    const app = createApp().with({ perk: { name: "mock" } });

    expect(app.explain()[1]).toMatchObject({ part: "perk", needs: ["silo"] });
  });

  test("keeps the real one where the stand-in is undefined, which not every compiler refuses", () => {
    const app = createApp();
    const others: object = { perk: undefined };

    expect(app.with(others)).toHaveProperty("options.parts.perk.part", {
      name: "real",
    });
  });

  test("refuses a name that is not there", () => {
    const app: Dawn = createApp();

    expect(() => app.with({ perks: {} })).toThrow(
      new Error('Dawn: there is no part "perks".'),
    );
    expect(() => app.with({ toString: {} })).toThrow(
      new Error('Dawn: there is no part "toString".'),
    );
  });
});
