/**
 * How long `attack` and `stress` take their time. In milliseconds.
 *
 * @example
 * ```ts
 * expect(await attack(createApp, { slow: 10 })).toEqual([]);
 * ```
 */
export type AttackOptions = {
  /** How late a slow part is. Longer than whatever your parts do in a test. */
  slow?: number;
  /** After this long, something that is not over hangs. */
  patience?: number;
};
