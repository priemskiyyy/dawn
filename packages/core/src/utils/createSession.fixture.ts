export type SessionState =
  { status: "loading" } | { status: "in"; user: string } | { status: "out" };

/** A session like the one of Anchor, that a test moves. */
export const createSession = (first: SessionState) => {
  let state = first;
  const listeners = new Set<() => void>();

  return {
    listeners,
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    set: (next: SessionState) => {
      state = next;

      for (const listener of listeners) {
        listener();
      }
    },
  };
};
