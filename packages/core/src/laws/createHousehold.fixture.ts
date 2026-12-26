import type { Part } from "src/types/Part";
import {
  createSession,
  type SessionState,
} from "src/utils/createSession.fixture";
import { Dawn } from "src/utils/Dawn";
import { follow } from "src/utils/follow";
import { readUser } from "src/utils/readUser.fixture";

/** Where the code of an app runs while its account changes. */
export type Place = "each" | "start" | "dispose" | "left" | "nobody";

/** What somebody does from there, or from outside. */
export type Act = SessionState | "start" | "dispose";

/** How many turns of the promises something takes. */
type Lengths = { start: number; end: number };

export type Household = {
  first: SessionState;
  people: { [name: string]: Lengths };
  /** Whether what belongs to somebody is a Dawn with two parts. */
  hasParts: boolean;
  left: number;
  nobody: number;
  /** What happens in there, and how often that place is reached before it does. */
  surprises: { place: Place; after: number; act: Act }[];
};

const turns = async (length: number) => {
  for (let turn = 0; turn < length; turn += 1) {
    await Promise.resolve();
  }
};

/** An account whose own code signs in and out, starts and ends it, and a list of what must never happen. */
export const createHousehold = ({
  first,
  people,
  hasParts,
  left,
  nobody,
  surprises,
}: Household) => {
  const source = createSession(first);
  const wrong: string[] = [];
  const answers: Promise<unknown>[] = [];
  /** Who has parts that began and are not down yet, one entry for each part. */
  let there: string[] = [];
  const open = surprises.map((surprise) => ({ ...surprise }));
  /** Whom the session named somebody else for since they came. */
  const gone = new Set<string>();
  let user = readUser(first);
  let isStarted = false;

  const act = (what: Act) => {
    if (what === "start") {
      isStarted = true;
      answers.push(account.start());

      return;
    }

    if (what === "dispose") {
      isStarted = false;
      answers.push(account.dispose());

      return;
    }

    user = readUser(what);

    for (const name of Object.keys(people)) {
      if (user !== undefined && user !== name) {
        gone.add(name);
      }
    }

    source.set(what);
  };

  const reach = (place: Place) => {
    for (const surprise of open.filter((one) => one.place === place)) {
      surprise.after -= 1;

      if (surprise.after === -1) {
        act(surprise.act);
      }
    }
  };

  const takes = (length = 0) => {
    if (length === 0) {
      return undefined;
    }

    return turns(length);
  };

  const createPart = (id: string): Part => {
    let ends = 0;

    return {
      start: () => {
        if (!isStarted) {
          wrong.push(`${id} came after the end`);
        }

        if (there.some((other) => other !== id)) {
          wrong.push(`${id} came while somebody else was there`);
        }

        there = [...there, id];
        reach("start");

        return takes(people[id]?.start);
      },
      dispose: async () => {
        ends += 1;

        if (ends > 1) {
          wrong.push(`${id} was told to go twice`);
        }

        reach("dispose");
        await takes(people[id]?.end);

        const place = there.indexOf(id);

        there = there.filter((_, index) => index !== place);
      },
    };
  };

  const account = follow({
    source,
    id: readUser,
    each: (id) => {
      if (user !== id || !isStarted) {
        wrong.push(`${id} was let in, and should not be there`);
      }

      gone.delete(id);
      reach("each");

      if (!hasParts) {
        return createPart(id);
      }

      return new Dawn({
        parts: {
          name: { part: createPart(id) },
          push: { part: createPart(id), needs: ["name"] },
        },
      });
    },
    left: (id) => {
      if (there.length > 0) {
        wrong.push(`${id} left before the end`);
      }

      if (!gone.has(id)) {
        wrong.push(`${id} left, and never went`);
      }

      reach("left");

      return takes(left);
    },
    nobody: () => {
      if (there.length > 0) {
        wrong.push("nobody was there, and somebody was");
      }

      reach("nobody");

      return takes(nobody);
    },
    onError: (error) => wrong.push(String(error)),
  });

  return {
    act,
    turns,
    /** Who is there once nothing is on its way any more, and who should be. */
    settle: async () => {
      await turns(400);
      await Promise.all(answers);

      const listeners = source.listeners.size;

      if (!isStarted) {
        return {
          is: { listeners, there },
          should: { listeners: 0, there: [] },
        };
      }

      // Whoever was there stays while the session is read again.
      if (user === undefined) {
        return { is: { listeners }, should: { listeners: 1 } };
      }

      return {
        is: { listeners, user: account.now(), there: [...new Set(there)] },
        should: {
          listeners: 1,
          user,
          there: [user].filter((name) => name !== null),
        },
      };
    },
    /** What must not have happened, and who is still there after the end. */
    end: async () => {
      open.length = 0;
      act("dispose");
      await turns(400);
      await Promise.all(answers);

      return { wrong, there, listeners: source.listeners.size };
    },
  };
};
