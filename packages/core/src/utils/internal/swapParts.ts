import type { DawnOptions } from "src/types/DawnOptions";
import type { LooseEntry } from "src/types/internal/LooseEntry";
import type { StandIns } from "src/types/StandIns";

type LooseEntries = { [name: string]: LooseEntry<string> };

/**
 * The same list with stand-ins.
 *
 * Two signatures, because a stand-in lacks what is private in the real one. A provider is promised the real one, and in a test it gets the stand-in. That is the whole point of a stand-in, and this is the only place that says so.
 */
export function swapParts<Parts>(
  options: DawnOptions<Parts>,
  others: StandIns<Parts>,
): DawnOptions<Parts>;

export function swapParts(
  options: { parts: LooseEntries },
  others: { [name: string]: object | undefined },
) {
  const parts = new Map(Object.entries(options.parts));

  for (const [name, part] of Object.entries(others)) {
    const entry = parts.get(name);

    if (entry === undefined) {
      throw new Error(`Dawn: there is no part "${name}".`);
    }

    if (part !== undefined) {
      parts.set(name, { ...entry, part });
    }
  }

  return { ...options, parts: Object.fromEntries(parts) };
}
