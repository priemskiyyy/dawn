import type { MockPart } from "src/types/MockPart";

/**
 * A part that does what the test says: `up()`, `fail(error)`, or nothing at all, which is a request that hangs.
 *
 * @example
 * ```ts
 * const session = createMockPart();
 * const test = app.with({ session });
 * const start = test.start();
 *
 * session.fail(new Error("offline"));
 * expect((await start).status).toBe("failed");
 * ```
 */
export function createMockPart(): MockPart;

/**
 * The same with whatever else the real one has, so that it can stand in for it.
 *
 * @example
 * ```ts
 * const test = app.with({ perk: createMockPart({ has: () => true }) });
 * ```
 */
export function createMockPart<Extra extends object>(
  extra: Extra & { [Key in keyof MockPart]?: never },
): Extra & MockPart;

export function createMockPart(extra: object = {}): MockPart {
  let settle = {
    up: () => {},
    fail: (_error: unknown) => {},
  };

  const mock: MockPart = {
    starts: 0,
    disposes: 0,
    start: () => {
      mock.starts += 1;

      return new Promise((up, fail) => {
        settle = { up, fail };
      });
    },
    dispose: () => {
      mock.disposes += 1;

      return Promise.resolve();
    },
    up: () => {
      settle.up();
    },
    fail: (error = new Error("failed")) => {
      settle.fail(error);
    },
  };

  return Object.assign(mock, extra);
}
