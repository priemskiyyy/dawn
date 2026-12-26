import type { createAnchor } from "src/createAnchor";
import { createApp } from "src/createApp";
import type { createFlags } from "src/createFlags";
import type { createSilo } from "src/createSilo";

export const app = createApp();

// Every hook knows this app, and not just any.
declare module "@priemskiyyy/dawn-react" {
  interface Register {
    app: typeof app;
  }
}

declare module "@priemskiyyy/anchor-react" {
  interface Register {
    anchor: ReturnType<typeof createAnchor>;
  }
}

declare module "@priemskiyyy/silo-react" {
  interface Register {
    silo: ReturnType<typeof createSilo>;
  }
}

declare module "@priemskiyyy/prism-react" {
  interface Register {
    prism: ReturnType<typeof createFlags>;
  }
}
