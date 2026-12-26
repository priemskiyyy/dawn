/** What happened and when, so that somebody with a phone can read it aloud. */
export const createJournal = () => {
  const began = performance.now();
  const listeners = new Set<() => void>();
  let lines: string[] = [];

  return {
    say: (line: string) => {
      lines = [
        ...lines,
        `${Math.round(performance.now() - began)} ms: ${line}`,
      ];

      for (const listener of listeners) {
        listener();
      }
    },
    get: () => lines,
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};
