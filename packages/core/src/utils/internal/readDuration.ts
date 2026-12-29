import { ms, type Duration } from "@priemskiyyy/noon";

// A timer counts in 32 bits. With one more it fires at once, so a long wait would become none.
const LONGEST = 2 ** 31 - 1;

const read = (duration: Duration) => {
  try {
    return ms(duration);
  } catch {
    return Number.NaN;
  }
};

/** In milliseconds. The type lets a few through that are no time, such as "-1s". */
export const readDuration = (duration: Duration) => {
  const length = read(duration);

  // `NaN` is not within the limit either.
  if (length <= LONGEST) {
    return length;
  }

  throw new RangeError(
    `Dawn: "${duration}" is no time. Write "2s", "12h" or "7d", at most 24 days.`,
  );
};
