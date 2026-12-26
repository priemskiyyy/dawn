import { createArithmetic } from "src/laws/createArithmetic.fixture";
import type { Departure } from "src/laws/Departure.fixture";
import type { Way } from "src/laws/Way.fixture";

// An app that went on without somebody still gives them this long at the end.
const TEN_SECONDS = 10_000;

/**
 * When each part of an app is told to go, as arithmetic: after the last one that needs it, and after its own start, unless that takes longer than it may.
 *
 * It shares no line with Dawn, and it has to stay like that. Where the two disagree, one of them is wrong.
 */
export const createDepartures = (
  ways: Way[],
  departures: { [name: string]: Departure },
  over: number,
) => {
  const { getTimes } = createArithmetic(ways);
  const begun = ways.filter(({ name }) => getTimes(name).starts <= over);

  const findDeparture = (name: string): Departure =>
    departures[name] ?? { takes: 0, endsWithin: null };

  /** When nobody waits for its start any more. */
  const settle = ({ name, optional, within, does }: Way) => {
    const { starts, up } = getTimes(name);

    const mayTake = optional === null ? within : TEN_SECONDS;
    const isOver = does.what === "fails" ? starts + does.after : up;

    return Math.max(over, Math.min(isOver, starts + mayTake));
  };

  /** Its start is not over when nobody waits any more. Something needed that took too long has failed already, and that was said then. */
  const hangs = (way: Way) => {
    const { name, optional, within, does } = way;
    const { starts, up } = getTimes(name);

    if (optional === null && starts + within <= over) {
      return false;
    }

    return (does.what === "fails" ? starts + does.after : up) > settle(way);
  };

  const tell = (way: Way): number => {
    const others = begun.filter(({ needs }) => needs.includes(way.name));

    return Math.max(over, getTimes(way.name).up, ...others.map(findEnd));
  };

  /** Up for the end of the app, or in time for it. What comes later is told to go too, and nobody waits for that. */
  const isWaitedFor = (way: Way) => {
    const { up } = getTimes(way.name);

    return up <= over || (up < Infinity && up <= settle(way));
  };

  /** When whatever it needs may go. */
  const findEnd = (way: Way): number => {
    if (!isWaitedFor(way)) {
      return settle(way);
    }

    const { takes, endsWithin } = findDeparture(way.name);

    return tell(way) + Math.min(takes, endsWithin ?? Infinity);
  };

  const isLate = ({ name }: Way) => {
    const { takes, endsWithin } = findDeparture(name);

    return endsWithin !== null && takes > endsWithin;
  };

  return {
    /** When each of them is told, if it ever comes up. */
    told: new Map(
      begun.flatMap((way) => {
        if (getTimes(way.name).up === Infinity) {
          return [];
        }

        return [[way.name, tell(way)]];
      }),
    ),
    /** Whose start is not over, or whose end takes longer than it may. */
    late: begun.flatMap((way) => {
      if (isWaitedFor(way) ? isLate(way) : hangs(way)) {
        return [way.name];
      }

      return [];
    }),
    /** When the app is done with all of them. */
    done: Math.max(over, ...begun.map(findEnd)),
  };
};
