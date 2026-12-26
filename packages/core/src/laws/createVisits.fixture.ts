/** Somebody, nobody, or not known yet. */
type User = string | null | undefined;

/** How a session goes, and how long everything takes that belongs to whoever is there. */
export type Session = {
  /** What it says and when, in this order. The first one is what it says at the start. */
  said: { at: number; user: User }[];
  people: { [user: string]: { start: number; end: number; fails: boolean } };
  left: number;
  nobody: number;
  /** When the app ends and starts again at once, or never. The session says nothing at that very moment. */
  again: number;
  /** When the app ends. The session says nothing from then on. */
  over: number;
};

/**
 * What has to be told to whom and when, as arithmetic. No promises and nothing that waits: each thing that the session says is taken one after the other, from the moment when the one before it is dealt with.
 *
 * It shares no line with `follow`, and it has to stay like that. Where the two disagree, one of them is wrong.
 */
export const createVisits = ({
  said,
  people,
  left,
  nobody,
  again,
  over,
}: Session) => {
  const visits: string[] = [];
  /** Until when somebody is busy. */
  let busy = 0;
  let last: string | null = null;
  let isUp = false;

  const tell = (what: string, length = 0) => {
    visits.push(`${busy} ${what}`);
    busy += length;
  };

  /** What it said until now, for whoever came with this one. What it says at the end of a wait comes after the wait. */
  const look = (index: number) =>
    said.filter((one, place) => place <= index || one.at < busy).at(-1)?.user;

  const end = () => {
    if (isUp && last !== null) {
      tell(`${last} ends`, people[last]?.end);
    }

    isUp = false;
  };

  const sayGoodbye = (next: string | null) => {
    if (last !== null && last !== next) {
      tell(`${last} left`, left);
      last = null;
    }
  };

  const begin = (user: string) => {
    tell(`${user} starts`, people[user]?.start);
    last = user;
    isUp = true;

    if (people[user]?.fails === true) {
      end();
    }
  };

  /** From one start to the end after it. */
  const live = (from: number, until: number) => {
    let isFirst = true;

    const follow = (index: number) => {
      const user = look(index);

      if (busy > until || user === undefined) {
        return;
      }

      const isNews = isFirst;

      isFirst = false;

      if (user === null && last === null) {
        if (isNews) {
          tell("nobody", nobody);
        }

        return;
      }

      if (user === last && isUp) {
        return;
      }

      end();
      sayGoodbye(user);

      // Somebody came or went while the last one ended.
      if (busy > until || look(index) !== user) {
        follow(index);
      } else if (user !== null) {
        begin(user);
      }
    };

    const before = said.findIndex(({ at }) => at >= from) - 1;

    if (from > 0) {
      busy = Math.max(busy, from);
      follow(before < -1 ? said.length - 1 : before);
    }

    for (const [index, { at }] of said.entries()) {
      if (at >= from && at < until) {
        busy = Math.max(busy, at);
        follow(index);
      }
    }

    // Whoever signed out right before the end did leave.
    const user = said.filter(({ at }) => at < until).at(-1)?.user;

    busy = Math.max(busy, until);
    end();

    if (user !== undefined) {
      sayGoodbye(user);
    }
  };

  if (again < over) {
    live(0, again);
    live(again, over);
  } else {
    live(0, over);
  }

  return visits;
};
