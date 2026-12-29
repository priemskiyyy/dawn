import * as fc from "fast-check";
import type { Way } from "src/laws/Way.fixture";

const NAMES = ["a", "b", "c", "d", "e", "f"];

const seed = fc.record({
  needs: fc.subarray(NAMES),
  isOptional: fc.boolean(),
  // Never the same moment as something else, because then both answers are right. A duration is whole, so the work is not.
  optional: fc.constantFrom(0, 1, 5, 10),
  within: fc.constantFrom(4, 9, 21),
  does: fc.record({
    what: fc.constantFrom<Way["does"]["what"]>(
      "comes up",
      "comes up",
      "comes up",
      "comes up",
      "fails",
      "hangs",
    ),
    after: fc.constantFrom(0, 0, 0.125, 1.125, 2.125, 5.125, 12.125),
  }),
});

/** Random apps with up to six parts, in any order, and without a wrong list. */
export const ways = fc
  .record({
    seeds: fc.array(seed, { minLength: 1, maxLength: NAMES.length }),
    order: fc.shuffledSubarray(NAMES, { minLength: NAMES.length }),
  })
  .map(({ seeds, order }) => {
    const made: Way[] = [];

    for (const [
      index,
      { needs, isOptional, optional, ...rest },
    ] of seeds.entries()) {
      // Only somebody who is there already, so there is no circle.
      const needed = made.filter(({ name }) => needs.includes(name));

      const canBeLeft =
        isOptional || needed.some((need) => need.optional !== null);

      made.push({
        ...rest,
        name: String(NAMES[index]),
        needs: needed.map(({ name }) => name),
        optional: canBeLeft ? optional : null,
      });
    }

    return order.flatMap((name) => made.filter((way) => way.name === name));
  });
