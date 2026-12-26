import { choosePatience } from "src/laws/choosePatience.fixture";
import { startLike } from "src/laws/startLike.fixture";
import type { Way } from "src/laws/Way.fixture";
import type { Clock } from "src/types/Clock";
import { Dawn } from "src/utils/Dawn";

/** An app whose parts do what their ways say. */
export const createRandomApp = (ways: Way[], clock: Clock) =>
  new Dawn({
    clock,
    parts: Object.fromEntries(
      ways.map((way) => [
        way.name,
        {
          part: { start: () => startLike(way, clock) },
          needs: way.needs,
          ...choosePatience(way),
        },
      ]),
    ),
  });
