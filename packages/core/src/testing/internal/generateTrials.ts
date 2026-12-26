import type { Fault } from "src/types/internal/Fault";
import type { FaultKind } from "src/types/internal/FaultKind";
import type { Trial } from "src/types/internal/Trial";

/** `null` is somebody who ends the app while it starts. */
type Mishap = Fault | null;

const KINDS: FaultKind[] = ["is slow", "fails first", "ends late"];

const createTrial = (mishaps: Mishap[]): Trial => ({
  faults: mishaps.filter((mishap) => mishap !== null),
  isCutShort: mishaps.includes(null),
});

const shuffle = <Item>(items: Item[], random: () => number) =>
  items
    .map((item) => ({ item, rank: random() }))
    .sort((one, other) => one.rank - other.rank)
    .map(({ item }) => item);

/** First every two mishaps at once, in any order, so that none of them is left to chance. Then three to five of them, for ever. */
export function* generateTrials(names: string[], random: () => number) {
  const mishaps: Mishap[] = [
    null,
    ...names.flatMap((part) => KINDS.map((kind) => ({ part, kind }))),
  ];

  const pairs = mishaps.flatMap((one, index) =>
    mishaps.slice(index + 1).map((other) => [one, other]),
  );

  for (const pair of shuffle(pairs, random)) {
    yield createTrial(pair);
  }

  while (true) {
    yield createTrial(
      shuffle(mishaps, random).slice(0, 3 + Math.floor(random() * 3)),
    );
  }
}
