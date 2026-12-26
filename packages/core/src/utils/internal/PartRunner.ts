import type { Clock } from "src/types/Clock";
import type { Duration } from "src/types/Duration";
import type { Slot } from "src/types/internal/Slot";
import type { SlotState } from "src/types/internal/SlotState";
import type { Problem } from "src/types/Problem";
import { ignore } from "src/utils/common/ignore";
import { isPromiseLike } from "src/utils/common/isPromiseLike";
import { afterwards } from "src/utils/internal/afterwards";
import { describeWait } from "src/utils/internal/describeWait";
import { endPart } from "src/utils/internal/endPart";
import { isUp } from "src/utils/internal/isUp";
import { readDuration } from "src/utils/internal/readDuration";
import { readNest } from "src/utils/internal/readNest";
import { startPart } from "src/utils/internal/startPart";

type PartRunnerOptions<Name extends string> = {
  /** In the order of the list, which says who starts first. */
  listed: Slot<Name>[];
  /** What is needed comes first. */
  sorted: Slot<Name>[];
  clock: Clock;
  // A method on purpose, as in `Entry`: an app is also used without knowing its names.
  onError(problem: Problem<Name>, during: "start" | "dispose"): void;
  /** Something may be different now. */
  onChange: () => void;
};

/** Of what never came up, nobody knows what it holds open. */
const NEVER_UP = ", because its start is not over";

/** Whether something in it can be up. In a Dawn that is so, whatever it is as a whole. */
const mayRun = <Name extends string>(slot: Slot<Name>) =>
  isUp(slot) || readNest(slot.rule.part) !== null;

/** Moves the parts of one app from one state to the next. What the app is as a whole, it does not know. */
export class PartRunner<Name extends string> {
  #listed;
  #sorted;
  #clock;
  #onError;
  #onChange;
  #isAdvancing = false;
  /** What did not end well. */
  #problems: Problem<Name>[] = [];
  /** `null` until the end begins. */
  #ending: Promise<Problem<Name>[]> | null = null;
  /** Answers whoever ends the app. */
  #whenDown = ignore;

  constructor({
    listed,
    sorted,
    clock,
    onError,
    onChange,
  }: PartRunnerOptions<Name>) {
    this.#listed = listed;
    this.#sorted = sorted;
    this.#clock = clock;
    this.#onError = onError;
    this.#onChange = onChange;
  }

  /** What failed may start again with the next `advance`. What is up, and has parts of its own, is asked again itself. */
  allowRetry() {
    for (const slot of this.#listed) {
      if (slot.state.status === "failed") {
        slot.state = { status: "waits" };
      }

      if (isUp(slot)) {
        this.#retryInside(slot);
      }
    }
  }

  /** Starts whatever can start, and gives up whoever needs what was given up. Nothing is awaited here, so parts without waiting are up when this comes back. */
  advance() {
    // A part that is up at once gets here from inside of the loop, which goes on anyway.
    if (this.#isAdvancing) {
      return;
    }

    this.#isAdvancing = true;

    for (
      let slot = this.#findNext();
      slot !== undefined;
      slot = this.#findNext()
    ) {
      this.#begin(slot);
    }

    this.#isAdvancing = false;
    this.#giveUpTheNeedy();
    this.#onChange();
  }

  isEnding() {
    return this.#ending !== null;
  }

  /**
   * Resolves with what did not end well, once everything is down or abandoned: after `within` at the latest. Without a time, whoever is around looks at the clock.
   *
   * Ends only once. Whoever asks again gets the same answer.
   */
  end = (within?: Duration) => {
    if (this.#ending !== null) {
      return this.#ending;
    }

    const backwards = [...this.#sorted].reverse();
    let stopTimer = ignore;

    // Before anything ends, so that a time that is none leaves the app as it is.
    if (within !== undefined) {
      stopTimer = this.#clock.after(readDuration(within), () => {
        this.abandon(within);
      });
    }

    const ending = new Promise<Problem<Name>[]>((resolve) => {
      this.#whenDown = () => {
        stopTimer();
        resolve(this.#problems);
      };
    });

    // This too, because a part that ends can ask what the app is, or end it once more.
    this.#ending = ending;
    this.#onChange();

    for (const slot of backwards) {
      slot.down = this.#takeDown(slot);
    }

    Promise.all(backwards.flatMap(({ down }) => down ?? [])).then(
      this.#whenDown,
      this.#whenDown,
    );

    return ending;
  };

  /** The same for the Dawn around it, and without a promise when it took no time. */
  takeDown = (within?: Duration) => {
    const ending = this.end(within);

    if (this.#sorted.every(({ isPassed }) => isPassed)) {
      return this.#problems;
    }

    return ending;
  };

  /** The time is over: whatever is left is told to go at once, and nobody waits for it. Answers who that was. */
  abandon = (within: Duration, outside: string[] = []) => {
    const late = [...this.#sorted].reverse().filter((slot) => !slot.isPassed);

    const names = late.flatMap((slot) => {
      const others = late.flatMap(({ rule, needs }) => {
        if (needs.includes(slot)) {
          return [rule.name];
        }

        return [];
      });

      return this.#abandon(slot, within, { others, outside });
    });

    this.#whenDown();

    return names;
  };

  #findNext() {
    // In the end nothing begins, also when a part asked for that from inside of the loop.
    if (this.isEnding()) {
      return undefined;
    }

    return this.#listed.find(
      ({ state, needs }) => state.status === "waits" && needs.every(isUp),
    );
  }

  #begin(slot: Slot<Name>) {
    const attempt: SlotState<Name> = {
      status: "starting",
      last: this.#clock.now() + slot.rule.startsWithin,
    };

    let isUpFirst = false;

    const rise = () => {
      isUpFirst = true;
      this.#rise(slot);
    };

    const fail = (error: unknown) => {
      if (isUpFirst) {
        // The next account is up already, and somebody has to hear of the last one.
        this.#onError({ part: slot.rule.name, error }, "start");
      } else if (slot.state === attempt && slot.ending === undefined) {
        // What was told to go in the middle of its start did not fail.
        this.#fail(slot, error);
      }
    };

    slot.state = attempt;
    slot.from = this.#clock.now();
    slot.until = null;

    if (slot.rule.isOptional && slot.rule.patience === 0) {
      this.#free(slot);
    }

    // One that was given up is tried again, and nobody waits a second time.
    if (slot.freed === Infinity) {
      slot.isAwaited = true;
      slot.stopTimer = this.#clock.after(slot.rule.patience, () => {
        this.#runOutOfPatience(slot);
      });
    }

    try {
      const answer = startPart(slot.rule.part, rise);

      if (isPromiseLike(answer)) {
        answer.then(rise, fail);
      } else {
        rise();
      }
    } catch (error) {
      fail(error);
    }
  }

  #runOutOfPatience(slot: Slot<Name>) {
    const { name, part, isOptional, patience } = slot.rule;

    if (!isOptional) {
      this.#fail(
        slot,
        new Error(
          `Dawn: "${name}" took longer than ${patience} ms${describeWait(readNest(part)?.listWaiting() ?? [])}.`,
        ),
      );

      return;
    }

    this.#free(slot);
    this.advance();
  }

  /** Also after it was too late, and also from an old attempt: what comes up is up, and a screen that says it failed goes away. */
  #rise(slot: Slot<Name>) {
    if (slot.state.status === "up" || slot.state.status === "ended") {
      return;
    }

    // It came up while it ends, and its end has to be over all the same.
    if (slot.ending !== undefined) {
      return;
    }

    this.#leaveAttempt(slot, { status: "up" });
    this.#free(slot);

    if (slot.isPassed) {
      this.#close(slot);
    }

    this.advance();
  }

  #retryInside({ rule: { name, part } }: Slot<Name>) {
    readNest(part)
      ?.start(ignore)
      ?.catch((error: unknown) => {
        this.#onError({ part: name, error }, "start");
      });
  }

  #fail(slot: Slot<Name>, error: unknown) {
    const problem = { part: slot.rule.name, error };

    this.#leaveAttempt(slot, { status: "failed", problem });

    if (slot.rule.isOptional) {
      this.#free(slot);
    }

    this.#onError(problem, "start");
    this.advance();
  }

  #leaveAttempt(slot: Slot<Name>, next: SlotState<Name>) {
    slot.state = next;
    slot.until = this.#clock.now();
    slot.stopTimer();
    slot.whenOver();
  }

  #free(slot: Slot<Name>) {
    // Once it ends, the app waits for nobody.
    if (this.#ending === null) {
      slot.freed = Math.min(slot.freed, this.#clock.now());
    }
  }

  /** Whoever needs what the app went on without is not there either. In the order of the needs, so that one pass is enough. */
  #giveUpTheNeedy() {
    for (const slot of this.#sorted) {
      const isHopeless = slot.needs.some(
        (need) => need.freed < Infinity && !isUp(need),
      );

      if (isHopeless) {
        this.#free(slot);
      }
    }
  }

  /** After whoever needs it. Of what is not there, nobody needs anything. */
  #takeDown(slot: Slot<Name>): Slot<Name>["down"] {
    const { state } = slot;

    if (state.status === "waits") {
      slot.isPassed = true;

      return undefined;
    }

    const before: Promise<unknown>[] = [];

    for (const { needs, down } of this.#sorted) {
      if (down !== undefined && needs.includes(slot)) {
        before.push(down);
      }
    }

    if (state.status === "starting") {
      const left = state.last - this.#clock.now();

      slot.stopTimer();

      // A Dawn is told in the middle of it, and waits for its own parts itself. What hangs since yesterday does not hold the rest.
      if (readNest(slot.rule.part) === null && left > 0) {
        before.push(
          new Promise<void>((resolve) => {
            slot.whenOver = resolve;
            slot.stopTimer = this.#clock.after(left, resolve);
          }),
        );
      }
    }

    const goDown = () => {
      // Somebody else took care of it after the limit.
      if (slot.isPassed) {
        return undefined;
      }

      if (mayRun(slot)) {
        this.#close(slot);
        this.#watch(slot);
      } else if (slot.state.status === "starting") {
        this.#blame(slot, NEVER_UP);
      }

      return afterwards(
        () => slot.ending,
        () => {
          slot.isPassed = true;

          return undefined;
        },
      );
    };

    // At once, because in a moment there can be a screen that belongs to somebody else.
    if (before.length === 0) {
      return goDown();
    }

    return Promise.all(before).then(goDown);
  }

  /** Tells it to go, and answers who is late: it, or what is late in there. Nobody, when it only waited for others. */
  #abandon(
    slot: Slot<Name>,
    within: Duration,
    { others, outside }: { others: string[]; outside: string[] },
  ) {
    const { name, part } = slot.rule;
    const nest = readNest(part);
    const isWaiting = others.length > 0;

    slot.isPassed = true;
    slot.stopTimer();

    if (slot.ending === undefined && mayRun(slot)) {
      this.#close(slot);
    }

    const around = isWaiting ? others : outside;
    const inside = nest?.abandon(within, around) ?? [];
    const waited = isWaiting || inside.length === 0 ? around : inside;

    // Of what has parts of its own, nobody out here knows how far it is.
    if (nest === null && slot.state.status === "starting") {
      this.#blame(slot, NEVER_UP);
    } else {
      this.#blame(slot, ` within ${within}${describeWait(waited)}`);
    }

    if (isWaiting) {
      return [];
    }

    if (inside.length > 0) {
      return inside;
    }

    return [name];
  }

  #blame({ rule: { name } }: Slot<Name>, why: string) {
    const problem = {
      part: name,
      error: new Error(`Dawn: "${name}" did not end${why}.`),
    };

    this.#problems.push(problem);
    this.#onError(problem, "dispose");
  }

  /** Tells it to go. */
  #close(slot: Slot<Name>) {
    const { name, part } = slot.rule;

    const finish = (errors: unknown[]) => {
      slot.state = { status: "ended" };
      slot.stopTimer();

      for (const error of errors) {
        const problem = { part: name, error };

        // Once nobody waits for it, the answer may be given already.
        if (!slot.isPassed) {
          this.#problems.push(problem);
        }

        this.#onError(problem, "dispose");
      }

      return undefined;
    };

    slot.ending = afterwards(() => endPart(part), finish);
  }

  /** What takes longer than its own time is abandoned alone, so that what it needs still ends in order. */
  #watch(slot: Slot<Name>) {
    const { ending } = slot;
    const { endsWithin } = slot.rule;

    if (ending === undefined || endsWithin === undefined) {
      return;
    }

    slot.ending = new Promise((resolve) => {
      ending.then(resolve, resolve);
      slot.stopTimer = this.#clock.after(readDuration(endsWithin), () => {
        this.#abandon(slot, endsWithin, { others: [], outside: [] });
        resolve(undefined);
      });
    });
  }
}
