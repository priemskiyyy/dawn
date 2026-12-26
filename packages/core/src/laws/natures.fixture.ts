import * as fc from "fast-check";
import type { Nature } from "src/laws/createWitness.fixture";

/** How the parts of a random app misbehave. Whoever is not in there does not. */
export const natures = fc.dictionary(
  fc.constantFrom("a", "b", "c", "d", "e", "f"),
  fc.record<Nature>({
    failures: fc.constantFrom(0, 1, 2),
    isEnding: fc.constantFrom(true, true, true, false),
  }),
);
