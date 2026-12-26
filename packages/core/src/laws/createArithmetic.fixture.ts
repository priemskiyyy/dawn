import type { Summary } from "src/laws/Summary.fixture";
import type { Way } from "src/laws/Way.fixture";

type Times = {
  starts: number;
  up: number;
  /** Something needed does not start, or not in time. */
  fails: number;
  /** The app goes on without something optional. */
  left: number;
};

/**
 * What an app has to be at any moment, as arithmetic. No events, no order, nothing that happens: three times are computed for each part from the times of its needs, and the status is read off them.
 *
 * It shares no line with Dawn, and it has to stay like that. Where the two disagree, one of them is wrong.
 */
export const createArithmetic = (ways: Way[]) => {
  const known = new Map<string, Times>();

  const find = (name: string) => {
    const way = ways.find((one) => one.name === name);

    if (way === undefined) {
      throw new Error(`Nobody is called ${name}.`);
    }

    return way;
  };

  const compute = ({ needs, optional, within, does }: Way): Times => {
    const needed = needs.map((need) => getTimes(need));
    const starts = Math.max(0, ...needed.map(({ up }) => up));
    const up = does.what === "comes up" ? starts + does.after : Infinity;
    const breaks = does.what === "fails" ? starts + does.after : Infinity;

    if (optional === null) {
      const isInTime = does.what === "comes up" && does.after < within;

      return {
        starts,
        up,
        fails: Math.min(breaks, isInTime ? Infinity : starts + within),
        left: Infinity,
      };
    }

    // By itself, or with a need that was left before it came.
    const leaves = needed.flatMap((need) => {
      if (need.left < need.up) {
        return [need.left];
      }

      return [];
    });

    return {
      starts,
      up,
      fails: Infinity,
      left: Math.min(starts + optional, breaks, ...leaves),
    };
  };

  const getTimes = (name: string): Times => {
    const times = known.get(name) ?? compute(find(name));

    known.set(name, times);

    return times;
  };

  const isUp = ({ name }: Way, now: number) => getTimes(name).up <= now;
  const isLeft = ({ name }: Way, now: number) => getTimes(name).left <= now;
  const listNames = (some: Way[]) => some.map(({ name }) => name);

  // What is left or up stays one of the two. So the app is ready when the last one is, and stays it.
  const ready = Math.max(
    0,
    ...ways.map(({ name }) => Math.min(getTimes(name).up, getTimes(name).left)),
  );

  return {
    /** When everything of one part happens, as long as the app does not end. */
    getTimes,
    /** When the app is ready for the first time, or `Infinity`. */
    ready,
    /** What the app went on without, also when it came later. */
    givenUp: listNames(
      ways.filter(({ name }) => getTimes(name).left < getTimes(name).up),
    ),
    /** What it is at that moment. */
    summarize: (now: number): Summary => {
      const missing = ways.filter((way) => !isUp(way, now));
      const failed = missing.filter(({ name }) => getTimes(name).fails <= now);

      if (failed.length > 0) {
        return { status: "failed", names: listNames(failed) };
      }

      if (ready <= now) {
        return { status: "ready", names: listNames(missing) };
      }

      return {
        status: "starting",
        names: listNames(missing.filter((way) => !isLeft(way, now))),
      };
    },
  };
};
