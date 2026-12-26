/**
 * What `createMockPart` gives back.
 *
 * @example
 * ```ts
 * const content: MockPart = createMockPart();
 * ```
 */
export type MockPart = {
  /** How often it was started and ended. */
  starts: number;
  disposes: number;
  start: () => Promise<void>;
  dispose: () => Promise<void>;
  /** Lets the last start succeed. */
  up: () => void;
  /** Lets the last start fail, with `Error: failed` if you say nothing. */
  fail: (error?: unknown) => void;
};
