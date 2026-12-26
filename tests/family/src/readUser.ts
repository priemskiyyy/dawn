import type { SessionState } from "@priemskiyyy/anchor";
import type { User } from "src/User";
import { match } from "ts-pattern";

/** Who is there: an id, `null` for nobody, and `undefined` while nobody knows. */
export const readUser = (state: SessionState<User, never>) =>
  match(state)
    .with({ status: "signed-in" }, ({ session }) => session.user.id)
    .with({ status: "signed-out" }, { status: "action-required" }, () => null)
    .with(
      { status: "initializing" },
      { status: "unavailable" },
      () => undefined,
    )
    .exhaustive();
