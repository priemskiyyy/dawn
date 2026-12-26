import { protect } from "src/utils/common/protect";

/** Whoever wants to hear that something is different. */
export const createListeners = () => {
  const listeners = new Set<() => void>();

  return {
    /** Gives back what ends it. */
    add: (listener: () => void) => {
      // Its own function, so that the same listener can be there twice.
      const listen = () => {
        listener();
      };

      listeners.add(listen);

      return () => {
        listeners.delete(listen);
      };
    },
    tell: () => {
      for (const listener of [...listeners]) {
        // An earlier one may have ended it.
        if (listeners.has(listener)) {
          protect(listener);
        }
      }
    },
  };
};
