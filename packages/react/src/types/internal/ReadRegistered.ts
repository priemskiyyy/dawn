import type { Dawn, Hint } from "@priemskiyyy/dawn";

/** What `Register` says. Something in there that is no app must not count as nothing, because then a wrong name would compile again. */
export type ReadRegistered<Registered> = Registered extends { app: infer App }
  ? App extends Dawn
    ? App
    : Hint<"What Register says is no app. If a function makes it, write { app: ReturnType<typeof createApp> }">
  : Dawn;
