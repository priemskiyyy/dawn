import type { Anchor } from "@priemskiyyy/anchor";
import { follow } from "@priemskiyyy/dawn";
import type { Part } from "@priemskiyyy/dawn";
import type { User } from "src/types/User";
import { match } from "ts-pattern";

type AccountOptions<Native> = {
  anchor: Anchor<User, Native, never>;
  /** What starts and ends with each account. */
  each: (id: string) => Part;
  /** Somebody signed out. */
  left: () => void;
  /** The app starts, and nobody is there. */
  nobody: () => void;
  onError: (error: unknown) => void;
};

/** What belongs to whoever is signed in. `undefined` is "nobody knows yet", and changes nothing. */
export const createAccount = <Native>({
  anchor,
  each,
  left,
  nobody,
  onError,
}: AccountOptions<Native>) =>
  follow({
    source: anchor.session,
    id: (state) =>
      match(state)
        .with({ status: "signed-in" }, ({ session }) => session.user.id)
        .with(
          { status: "signed-out" },
          { status: "action-required" },
          () => null,
        )
        .with(
          { status: "initializing" },
          { status: "unavailable" },
          () => undefined,
        )
        .exhaustive(),
    each,
    left,
    nobody,
    onError,
  });
