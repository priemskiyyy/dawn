/** A part that says loudly when somebody uses it while it is not open. */
export const createStore = () => {
  let isOpen = false;

  return {
    start: async () => {
      await Promise.resolve();
      isOpen = true;
    },
    dispose: () => {
      isOpen = false;
    },
    read: () => {
      if (!isOpen) {
        throw new Error("not open");
      }
    },
  };
};
