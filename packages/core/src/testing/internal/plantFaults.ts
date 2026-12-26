import type { Fault } from "src/types/internal/Fault";
import type { FaultKind } from "src/types/internal/FaultKind";
import type { Part } from "src/types/Part";
import { ignore } from "src/utils/common/ignore";
import { wait } from "src/utils/common/wait";
import type { Dawn } from "src/utils/Dawn";
import { endPart } from "src/utils/internal/endPart";
import { startPart } from "src/utils/internal/startPart";

type Whole = Required<Part>;

type Soil = {
  slow: number;
  /** How to end what did start, and failed only because the test said so. Dawn ends nothing that failed. */
  leftovers: Set<Whole["dispose"]>;
};

const PLANTS: { [Kind in FaultKind]: (part: Whole, soil: Soil) => Whole } = {
  "is slow": ({ start, dispose }, { slow }) => ({
    start: async () => {
      await wait(slow);
      await start();
    },
    dispose,
  }),

  "fails first": ({ start, dispose }, { leftovers }) => {
    let isFirst = true;

    return {
      start: async () => {
        await start();

        if (isFirst) {
          isFirst = false;
          leftovers.add(dispose);
          throw new Error("This failure was planted by the test.");
        }

        leftovers.delete(dispose);
      },
      dispose,
    };
  },

  "ends late": ({ start, dispose }, { slow }) => ({
    start,
    dispose: async () => {
      await wait(slow);
      await dispose();
    },
  }),
};

/** The same app, with something wrong. Its parts do what they do, only later or not at first. `clean` ends what Dawn does not know of. */
export const plantFaults = (app: Dawn, faults: Fault[], slow: number) => {
  const soil: Soil = { slow, leftovers: new Set() };
  const changed: { [name: string]: Whole } = {};

  for (const { part, kind } of faults) {
    const real: Part = app.options.parts[part]?.part ?? {};

    const whole = changed[part] ?? {
      start: () => startPart(real, ignore),
      dispose: async () => {
        const errors = await endPart(real);

        if (errors.length > 0) {
          throw errors[0];
        }
      },
    };

    changed[part] = PLANTS[kind](whole, soil);
  }

  const clean = () =>
    Promise.allSettled([...soil.leftovers].map((dispose) => dispose()));

  return { app: app.with(changed), clean };
};
