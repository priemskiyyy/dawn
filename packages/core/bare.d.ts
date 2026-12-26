// All that the core may expect of the place where it runs. A browser, a phone and a server have these four. `tsconfig.bare.json` compiles it with them and with nothing else.

declare const console: { error: (...data: unknown[]) => void };

declare const performance: { now: () => number };

declare const setTimeout: <Value>(
  run: (value: Value) => void,
  length?: number,
  value?: Value,
) => number;

declare const clearTimeout: (timer: number | undefined) => void;
