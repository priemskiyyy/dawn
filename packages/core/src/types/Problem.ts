/**
 * What went wrong, and in which part.
 *
 * @example
 * ```ts
 * const report = ({ part, error }: Problem) => flare.capture(error, { tags: { part } });
 * ```
 */
export type Problem<Name extends string = string> = {
  part: Name;
  error: unknown;
};
