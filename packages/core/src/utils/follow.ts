import type { Duration } from "src/types/Duration";
import type { Followed } from "src/types/Followed";
import type { FollowOptions } from "src/types/FollowOptions";
import type { Nest } from "src/types/internal/Nest";
import type { Part } from "src/types/Part";
import { complain } from "src/utils/common/complain";
import { ignore } from "src/utils/common/ignore";
import { protect } from "src/utils/common/protect";
import { MARK } from "src/utils/constants/mark";
import { afterwards } from "src/utils/internal/afterwards";
import { createLine } from "src/utils/internal/createLine";
import { createListeners } from "src/utils/internal/createListeners";
import { createPatience } from "src/utils/internal/createPatience";
import { endPart } from "src/utils/internal/endPart";
import { readNest } from "src/utils/internal/readNest";
import { startPart } from "src/utils/internal/startPart";

/** How long what belongs to somebody has, before the next one is let in. */
const PATIENCE = "10s";

/** From one start to the end after it. A change belongs to the one that it came from, and does nothing after the end of that. */
type Run = {
  /** Ends the listening. `null` before the start. */
  stop: (() => void) | null;
  /** Whether the session said who is there, or that nobody is. */
  isKnown: boolean;
};

/**
 * A part that follows somebody: what belongs to one account starts and ends with it, in the same moment when nobody is in the way. The last account ends before the next one starts, and whoever came and went in between is never started.
 *
 * @example
 * ```ts
 * const account = follow({
 *   source: anchor.session,
 *   id: (state) => (state.status === "signed-in" ? state.session.user.id : null),
 *   each: (id) => ({ start: () => push.login(id), dispose: () => push.logout() }),
 *   left: () => drafts.clear(),
 *   onError: (error) => flare.capture(error),
 * });
 * ```
 */
export const follow = <State, Id extends string, P>({
  source,
  id,
  each,
  left,
  nobody,
  onError,
}: FollowOptions<State, Id, P>): Followed<Id> => {
  const line = createLine();
  const listeners = createListeners();
  /** Who was here last, also when their parts did not start. */
  let last: Id | null = null;
  /** What belongs to the last one, from the start until it is down. */
  let held: Part | null = null;
  /** Whose parts are up. */
  let up: Id | null = null;

  /** Whether it was told to go in the middle of its start, so that nobody calls that a failure. */
  let isCut = false;
  let run: Run = { stop: null, isKnown: false };
  /** Tells the Dawn around it that everything is as it should be. */
  let comeUp = ignore;
  /** Nobody would come in any more behind something that hangs. It is over when the Dawn around it gives up. */
  const patience = createPatience();

  /** What has parts of its own has a time for each of them. */
  const startInTime = (part: Part) => {
    const answer = startPart(part, ignore);

    if (readNest(part) !== null) {
      return answer;
    }

    return patience.wait(
      answer,
      "what belongs to an account did not start",
      PATIENCE,
    );
  };

  const report = (error: unknown) => {
    if (onError === undefined) {
      complain("Dawn: what belongs to an account failed.", error);

      return;
    }

    protect(() => {
      onError(error);
    });
  };

  /** The same, and answers it for whoever ends all of this. */
  const tell = (error: unknown) => {
    report(error);

    return [error];
  };

  /** For what nobody waits for. Never rejects. */
  const dare = (run: () => unknown): unknown => afterwards(run, ignore, report);

  /** Answers what went wrong, and never rejects. The answer has told its own errors, so only that it is late is told here. */
  const waitFor = (
    answer: unknown[] | Promise<unknown[]>,
    what: string,
    within?: Duration,
  ) =>
    afterwards<unknown[], unknown[]>(
      () => patience.wait(answer, what, within),
      (errors) => errors,
      (error) => {
        // The Dawn around it has said that already.
        if (patience.isOver()) {
          return [];
        }

        return tell(error);
      },
    );

  /** `undefined` when nobody can say, and when it ended since: the end of the app is no sign out. */
  const look = (mine: Run) => {
    if (run !== mine) {
      return undefined;
    }

    try {
      return id(source.get());
    } catch (error) {
      report(error);

      return undefined;
    }
  };

  /** What belongs to the last one can have parts of its own too. */
  const readInside = () => {
    if (held === null) {
      return null;
    }

    return readNest(held);
  };

  /** Tells what has parts of its own at once, because in the middle of its start it would begin with all of the others first. */
  const cut = (within?: Duration) => {
    const inside = readInside();

    if (inside !== null) {
      isCut = true;
      dare(() => inside.end(within));
    }
  };

  const say = (next: Id | null) => {
    if (up === next) {
      return;
    }

    up = next;
    listeners.tell();
  };

  /** Answers what went wrong. */
  const endHeld = (within?: Duration) => {
    if (held === null) {
      return [];
    }

    const part = held;

    say(null);

    return afterwards(
      () =>
        waitFor(
          afterwards(
            () => endPart(part, within),
            (errors) => errors.flatMap(tell),
          ),
          "what belongs to an account did not end",
          within,
        ),
      (errors) => {
        held = null;

        return errors;
      },
    );
  };

  const cleanUp = (work: () => unknown) =>
    waitFor(
      afterwards<unknown, unknown[]>(work, () => [], tell),
      "what cleans up after an account did not end",
      PATIENCE,
    );

  /** Ends what belongs to the last one, and cleans up after whoever left. `next` is `undefined` for the end of the app, which is no sign out. Answers what went wrong. */
  const leave = (next: Id | null | undefined, within?: Duration) =>
    afterwards(
      () => endHeld(within),
      (errors) => {
        if (next === undefined || last === null || last === next) {
          return errors;
        }

        const gone = last;

        last = null;

        return afterwards(
          () => cleanUp(() => left?.(gone)),
          (others) => [...errors, ...others],
        );
      },
    );

  const begin = (next: Id, mine: Run) => {
    last = next;
    isCut = false;

    const part = each(next);

    // It can end in the middle of that too.
    if (run !== mine) {
      return undefined;
    }

    held = part;

    return afterwards(
      () => startInTime(part),
      () => {
        // It was up right before it heard of that.
        if (isCut) {
          return endHeld(PATIENCE);
        }

        say(next);
        comeUp();

        return undefined;
      },
      (error) => {
        // What breaks because nobody waits for it any more is no failure.
        const isExpected = isCut || patience.isOver();

        return afterwards(
          () => endHeld(PATIENCE),
          () => {
            if (isExpected) {
              return undefined;
            }

            // After the end, nobody hears what `start` throws.
            if (run !== mine) {
              report(error);

              return undefined;
            }

            throw error;
          },
        );
      },
    );
  };

  /** `stay` is for when nobody came or went. */
  const change = (mine: Run, stay: () => unknown = ignore): unknown => {
    const wanted = look(mine);

    if (wanted === undefined) {
      return undefined;
    }

    const isFirst = !mine.isKnown;

    mine.isKnown = true;

    // Both, because somebody whose parts did not start can sign out too.
    if (wanted === up && wanted === last) {
      // Before the cleaning, because nobody has to look at a splash for that.
      comeUp();

      if (isFirst && wanted === null) {
        return cleanUp(() => nobody?.());
      }

      return dare(stay);
    }

    const goOn = () => {
      // Somebody came or went while the last one ended, so all of it once more.
      if (look(mine) !== wanted) {
        return change(mine);
      }

      if (wanted === null) {
        comeUp();

        return undefined;
      }

      return begin(wanted, mine);
    };

    return afterwards(() => leave(wanted, PATIENCE), goOn);
  };

  /** Whoever is there now does not wait for the whole start of the last one. */
  const hurry = (mine: Run) => {
    if (held === null || up !== null) {
      return;
    }

    const wanted = look(mine);

    if (wanted !== undefined && wanted !== last) {
      cut(PATIENCE);
    }
  };

  /** What is optional in there failed, and nobody else would ask it again. */
  const retryInside = () => readInside()?.start(ignore);

  const start = async () => {
    const mine = run;

    if (mine.stop === null) {
      patience.begin();

      const halt = source.subscribe(() => {
        dare(() => line.add(() => change(mine)));
        hurry(mine);
      });

      // It can end in the middle of that. Then nobody else would stop listening.
      if (run !== mine) {
        dare(halt);

        return;
      }

      mine.stop = halt;
      await line.add(() => change(mine));

      return;
    }

    await line.add(() => change(mine, retryInside));
  };

  const end = (within?: Duration) => {
    const { stop } = run;

    // Before anybody else is asked, because they can end it once more.
    run = { stop: null, isKnown: false };

    if (stop === null) {
      return line.add(() => endHeld(within));
    }

    // Whoever signed out right before the end did leave.
    const wanted = look(run);

    dare(stop);

    const answer = line.add(() => leave(wanted, within));

    cut(within);

    return answer;
  };

  const nest: Nest = {
    start: (whenUp) => {
      comeUp = whenUp;

      return start();
    },
    end,
    abandon: (within, outside) => {
      patience.end();

      return readInside()?.abandon(within, outside) ?? [];
    },
    listWaiting: () => readInside()?.listWaiting() ?? [],
  };

  const part = {
    start,
    dispose: async () => {
      await end(PATIENCE);
    },
    now: () => up,
    subscribe: listeners.add,
    flush: line.flush,
  };

  return Object.defineProperty(part, MARK, { value: nest });
};
