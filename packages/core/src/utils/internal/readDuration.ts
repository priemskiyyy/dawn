import type { Duration } from "src/types/Duration";

const SIZES = new Map([
  ["ms", 1],
  ["s", 1_000],
  ["m", 60_000],
  ["h", 3_600_000],
  ["d", 86_400_000],
]);

/** In milliseconds. The type lets a few through that are no time, such as "-1s". */
export const readDuration = (duration: Duration) => {
  const [, amount, unit = ""] =
    /^(\d+(?:\.\d+)?)(ms|[smhd])$/.exec(duration) ?? [];

  const size = SIZES.get(unit);

  if (size === undefined) {
    throw new RangeError(
      `Dawn: "${duration}" is no time. Write "2s", "12h" or "7d".`,
    );
  }

  return Number(amount) * size;
};
