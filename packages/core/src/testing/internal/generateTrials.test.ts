import { generateTrials } from "src/testing/internal/generateTrials";
import type { Trial } from "src/types/internal/Trial";
import { createRandom } from "src/utils/common/createRandom";
import { expect, test } from "vitest";

const take = (count: number, seed: number) => {
  const taken: Trial[] = [];

  for (const trial of generateTrials(["db", "jobs"], createRandom(seed))) {
    if (taken.length === count) {
      break;
    }

    taken.push(trial);
  }

  return taken;
};

const count = ({ faults, isCutShort }: Trial) =>
  faults.length + (isCutShort ? 1 : 0);

// Seven things can go wrong with two parts and an early end, and these are all the pairs of them.
const PAIRS = 21;

test("every two things go wrong together once, before chance has a say", () => {
  const pairs = take(PAIRS, 1).map((trial) => JSON.stringify(trial));

  expect(new Set(pairs).size).toBe(PAIRS);
  expect(take(PAIRS, 1).map(count)).toEqual(Array(PAIRS).fill(2));
});

test("then three to five things go wrong at once, for as long as somebody asks", () => {
  const counts = take(PAIRS + 200, 1)
    .slice(PAIRS)
    .map(count);

  expect(new Set(counts)).toEqual(new Set([3, 4, 5]));
});

test("another seed tries them in another order, and the same one in the same", () => {
  expect(take(PAIRS, 1)).toEqual(take(PAIRS, 1));
  expect(take(PAIRS, 1)).not.toEqual(take(PAIRS, 2));
});
