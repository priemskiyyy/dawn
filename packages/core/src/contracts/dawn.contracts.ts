import {
  Dawn,
  type Duration,
  type Part,
  type Problem,
  type Row,
  type Status,
} from "src/index";
import { attack, createMockPart, stress, waterfall } from "src/testing";
import { match } from "ts-pattern";

/** Like a library of yours, with something private that no stand-in can have. */
class Perk {
  #features = new Set<string>();

  start = async (options: { identity?: string } = {}) => {
    await Promise.resolve(options);
  };

  dispose = () => {
    this.#features.clear();
  };

  has = (feature: string): boolean => this.#features.has(feature);
}

declare const perk: Perk;

const app = new Dawn({
  parts: {
    silo: { part: { dispose: () => {} } },
    perk: {
      part: perk,
      needs: ["silo"],
      within: "5s",
      provide: (children, { has }) => [has("export"), children],
    },
    flags: { part: { start: () => 1 }, optional: "1s" },
    toast: { provide: (children) => children },
  },
  onError: ({ part, error, during }) => {
    const who: Name = part;
    const when: "start" | "dispose" = during;

    console.error(who, when, error);
  },
});

type Name = "silo" | "perk" | "flags" | "toast";

export const now: Status<Name> = app.now();
export const rows: Row<Name>[] = app.explain();
export const problems: Promise<Problem<Name>[]> = app.dispose("25s");
export const stop: () => void = app.subscribe(() => {});

export const describe = (status: Status<Name>): string =>
  match(status)
    .with({ status: "ready" }, ({ without }) => without.join())
    .with({ status: "failed" }, (failed) => String(failed.problems[0]?.error))
    .with({ status: "starting" }, ({ waiting }) => waiting.join())
    .with({ status: "idle" }, { status: "ended" }, ({ status: word }) => word)
    .exhaustive();

// Three cases are enough for what `start` resolves with.
export const begin = async (): Promise<string> =>
  match(await app.start())
    .with({ status: "ready" }, ({ without }) => without.join())
    .with({ status: "failed" }, ({ problems: [first] }) => String(first?.part))
    .with({ status: "ended" }, () => "gone")
    .exhaustive();

export const hopeful = async () =>
  match(await app.start())
    .with({ status: "ready" }, () => 1)
    .with({ status: "ended" }, () => 2)
    // @ts-expect-error nobody thought of an app that does not start
    .exhaustive();

export const forgetful = (status: Status) =>
  match(status)
    .with({ status: "ready" }, () => 1)
    .with({ status: "failed" }, () => 2)
    // @ts-expect-error nobody thought of idle, starting and ended
    .exhaustive();

// A stand-in needs what is public, and nothing else.
export const mocked = app.with({
  perk: { start: async () => {}, dispose: () => {}, has: () => false },
});

export const mockedToo = app.with({
  perk: createMockPart({ has: (): boolean => false }),
});

// Without its names, an app fits wherever any app does.
export const any: Dawn = app;
export const part: Part = app;
export const outer = new Dawn({ parts: { app: { part: app } } });
export const drawn: string = waterfall(app);
export const found: Promise<string[]> = attack(() => app);
export const foundMore: Promise<string[]> = stress(() => app, { runs: 9 });

// Names that are only known later.
declare const names: string[];

export const later: Dawn = new Dawn({
  parts: Object.fromEntries(names.map((name) => [name, { needs: names }])),
});

declare const isEager: boolean;

export const either = new Dawn({
  parts: { flags: { part: isEager ? perk : {}, optional: "0s" } },
});

export const wrongName = new Dawn({
  // @ts-expect-error nothing is called sil
  parts: { silo: { part: {} }, perk: { part: perk, needs: ["sil"] } },
});

export const itself = new Dawn({
  // @ts-expect-error nobody needs itself
  parts: { silo: { part: {} }, perk: { part: perk, needs: ["perk"] } },
});

export const both = new Dawn({
  // @ts-expect-error needed and optional at once
  parts: { silo: { part: {}, within: "1s", optional: "1s" } },
});

export const noTime = new Dawn({
  // @ts-expect-error no such time
  parts: { silo: { part: {}, optional: "soon" } },
});

export const wrongWord = new Dawn({
  // @ts-expect-error a wrong word
  parts: { silo: { part: {}, optinal: "1s" } },
});

declare const prism: {
  start: (options: { context: object }) => Promise<void>;
  dispose: () => void;
};

export const needsOptions = new Dawn({
  // @ts-expect-error its start needs something, so it has to be written out
  parts: { flags: { part: prism } },
});

export const writtenOut = new Dawn({
  parts: {
    flags: {
      part: {
        start: () => prism.start({ context: {} }),
        dispose: prism.dispose,
      },
    },
  },
});

// @ts-expect-error no such part
export const wrongPart = app.with({ per: {} });

// @ts-expect-error a stand-in without `has`
export const halfMock = app.with({ perk: { start: () => Promise.resolve() } });

// @ts-expect-error no such time
export const wrongEnd = app.dispose("soon");

// @ts-expect-error a mock has these itself
export const twice = createMockPart({ up: () => {} });

export const times: Duration[] = ["300ms", "2s", "1.5m", "12h", "7d"];
