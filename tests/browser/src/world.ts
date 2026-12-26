/** Everything around the app that a test changes from outside, and what the app did there. */
export const createWorld = () => {
  const listeners = new Set<() => void>();

  const world = {
    /** What the server of the content does when somebody asks. */
    content: "there",
    user: "ada",
    /** What was done for whoever is signed in. */
    said: new Array<string>(),
    starts: { content: 0, offers: 0 },
    renders: { splash: 0, home: 0 },
    /** How often the theme began from nothing. */
    themes: 0,
    signIn: (user: string) => {
      world.user = user;

      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };

  return world;
};

export const world = createWorld();
