import type { Duration } from "src/types/Duration";

const SIZES = new Map([
  ["ms", 1],
  ["s", 1_000],
  ["m", 60_000],
  ["h", 3_600_000],
  ["d", 86_400_000],
]);

// A timer counts in 32 bits. With one more it fires at once, so a long wait would become none.
const LONGEST = 2 ** 31 - 1;

/** In milliseconds. The type lets a few through that are no time, such as "-1s". */
export const readDuration = (duration: Duration) => {
  const [, amount, unit = ""] =
    /^(\d+(?:\.\d+)?)(ms|[smhd])$/.exec(duration) ?? [];

  // What is no time is `NaN`, and that is not within the limit either.
  const length = Number(amount) * (SIZES.get(unit) ?? Number.NaN);

  if (length <= LONGEST) {
    return length;
  }

  throw new RangeError(
    `Dawn: "${duration}" is no time. Write "2s", "12h" or "7d", at most 24 days.`,
  );
};
