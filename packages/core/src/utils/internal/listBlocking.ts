import type { Slot } from "src/types/internal/Slot";

/** The one that the app stopped waiting for last. */
const findLast = <Name extends string>(slots: Slot<Name>[]) => {
  let last: Slot<Name> | null = null;

  for (const slot of slots) {
    if (last === null || slot.freed > last.freed) {
      last = slot;
    }
  }

  return last;
};

/** Without which parts the app would have been ready sooner: the last one, what that one waited for, and so on. */
export const listBlocking = <Name extends string>(slots: Slot<Name>[]) => {
  const blocking = new Set<Slot<Name>>();

  // Nobody can say it while the app still waits.
  if (slots.some(({ freed }) => freed === Infinity)) {
    return blocking;
  }

  for (let slot = findLast(slots); slot !== null; slot = findLast(slot.needs)) {
    if (slot.isAwaited) {
      blocking.add(slot);
    }
  }

  return blocking;
};
