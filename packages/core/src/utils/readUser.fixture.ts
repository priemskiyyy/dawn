import type { SessionState } from "src/utils/createSession.fixture";
import { match } from "ts-pattern";

export const readUser = (state: SessionState) =>
  match(state)
    .with({ status: "in" }, ({ user }) => user)
    .with({ status: "out" }, () => null)
    .with({ status: "loading" }, () => undefined)
    .exhaustive();
