import type { Answer } from "src/types/Answer";
import type { Child } from "src/types/Child";
import type { DawnOptions } from "src/types/DawnOptions";
import type { Duration } from "src/types/Duration";
import type { Slot } from "src/types/internal/Slot";
import type { NameOf } from "src/types/NameOf";
import type { StandIns } from "src/types/StandIns";
import type { Status } from "src/types/Status";
import { protect } from "src/utils/common/protect";
import { MARK } from "src/utils/constants/mark";
import { createListeners } from "src/utils/internal/createListeners";
import { createNest } from "src/utils/internal/createNest";
import { createRules } from "src/utils/internal/createRules";
import { createSlots } from "src/utils/internal/createSlots";
import { explainSlot } from "src/utils/internal/explainSlot";
import { isSameStatus } from "src/utils/internal/isSameStatus";
import { listBlocking } from "src/utils/internal/listBlocking";
import { PartRunner } from "src/utils/internal/PartRunner";
import { readStatus } from "src/utils/internal/readStatus";
import { swapParts } from "src/utils/internal/swapParts";
import { systemClock } from "src/utils/internal/systemClock";

/**
 * Starts everything an app is made of, in the right order, and ends it in the other one. Making it does nothing yet, apart from throwing when the list is wrong.
 *
 * @example
 * ```ts
 * export const app = new Dawn({
 *   parts: {
 *     silo: { part: { start: silo.ready, dispose: silo.dispose } },
 *     session: { part: anchor, needs: ["silo"], within: "5s" },
 *     flags: { part: flags, optional: "500ms" },
 *   },
 *   onError: ({ part, error }) => flare.capture(error, { tags: { part } }),
 * });
 *
 * const now = await app.start();
 * ```
 */
export class Dawn<Parts = { [name: string]: unknown }> {
  /** What it was made of. `with` takes this and changes some parts. */
  options: DawnOptions<Parts>;

  #clock;
  /** In the order of the list. */
  #listed: Slot<NameOf<Parts>>[];
  /** What is needed comes first. */
  #sorted: Slot<NameOf<Parts>>[];
  #runner: PartRunner<NameOf<Parts>>;

  #status: Status<NameOf<Parts>> = { status: "idle" };
  #listeners = createListeners();
  /** When somebody asked it to start for the first time. */
  #started: number | null = null;

  constructor(options: DawnOptions<Parts>) {
    const { listed, sorted } = createSlots(createRules(options.parts));

    this.options = options;
    this.#clock = options.clock ?? systemClock;
    this.#listed = listed;
    this.#sorted = sorted;
    this.#runner = new PartRunner({
      listed,
      sorted,
      clock: this.#clock,
      onError: (problem, during) => {
        protect(() => options.onError?.({ ...problem, during }));
      },
      onChange: () => {
        this.#tell();
      },
    });

    // So that a Dawn inside a Dawn is known as one, and nobody sees it otherwise.
    Object.defineProperty(this, MARK, {
      value: createNest({
        start: this.start,
        now: this.now,
        subscribe: this.subscribe,
        end: this.#runner.takeDown,
        abandon: this.#runner.abandon,
      }),
    });
  }

  /**
   * Starts what can start, and resolves when the app is ready or has failed. Never rejects.
   *
   * Called again, it is the retry: it starts what failed and nothing else, also what is optional. What needs no waiting is up before this comes back.
   *
   * @example
   * ```ts
   * const now = await app.start();
   *
   * if (now.status === "failed") {
   *   console.log(now.problems);
   * }
   * ```
   */
  start = () => {
    this.#started = this.#started ?? this.#clock.now();

    // Asked twice while it starts, nobody saw yet that something failed.
    if (this.#status.status === "failed" || this.#status.status === "ready") {
      this.#runner.allowRetry();
    }

    this.#runner.advance();

    return this.#waitForAnswer();
  };

  /**
   * Ends everything, whoever needs something before what it needs. Never rejects.
   *
   * Whatever is not down after `within` is told to go at once, and nobody waits for it any longer. Resolves with what did not end well, and `[]` is good. An app that ended does not start again.
   *
   * @example
   * ```ts
   * const problems = await app.dispose("25s");
   * ```
   */
  dispose = (within: Duration = "10s") => this.#runner.end(within);

  /**
   * What the app is now. The same object until something is different.
   *
   * @example
   * ```ts
   * const isHealthy = app.now().status === "ready";
   * ```
   */
  now = () => this.#status;

  /**
   * Calls `listener` whenever `now()` is something else. Gives back what ends it.
   *
   * @example
   * ```ts
   * const stop = app.subscribe(() => console.log(app.now()));
   * ```
   */
  subscribe = this.#listeners.add;

  /**
   * Puts every provider around `children`, also those of parts that are not up. The first in the list is the outermost, and what is needed is always further outside.
   *
   * @example
   * ```tsx
   * renderToString(<>{app.provide(<Page />)}</>);
   * ```
   */
  provide = (children: Child): Child =>
    this.#sorted.reduceRight<Child>(
      (inside, { rule }) => rule.provide(inside),
      children,
    );

  /**
   * Where the time went, and why something is not up. One row for each part, in the order of the list.
   *
   * @example
   * ```ts
   * console.table(app.explain());
   * ```
   */
  explain = () => {
    const blocking = listBlocking(this.#listed);

    return this.#listed.map((slot) =>
      explainSlot(slot, {
        origin: this.#started ?? 0,
        isBlocking: blocking.has(slot),
      }),
    );
  };

  /**
   * The same app with stand-ins, for a test. Nothing of this one is shared: the new one was never started.
   *
   * @example
   * ```ts
   * const test = app.with({ perk: createTestPerk() });
   * ```
   */
  with(others: StandIns<Parts>) {
    return new Dawn<Parts>(swapParts(this.options, others));
  }

  #tell() {
    const next: Status<NameOf<Parts>> = this.#runner.isEnding()
      ? { status: "ended" }
      : readStatus(this.#listed);

    if (isSameStatus(this.#status, next)) {
      return;
    }

    this.#status = next;
    this.#listeners.tell();
  }

  #waitForAnswer() {
    return new Promise<Answer<NameOf<Parts>>>((resolve) => {
      const look = () => {
        const now = this.#status;

        // Idle is what a part sees that asks from inside of its own start.
        if (now.status === "starting" || now.status === "idle") {
          return;
        }

        stop();
        resolve(now);
      };

      const stop = this.subscribe(look);

      look();
    });
  }
}
