import type { Summary } from "src/laws/Summary.fixture";
import type { Status } from "src/types/Status";
import { match } from "ts-pattern";

const listNames = (now: Status) =>
  match(now)
    .with({ status: "starting" }, ({ waiting }) => waiting)
    .with({ status: "ready" }, ({ without }) => without)
    .with({ status: "failed" }, ({ problems }) =>
      problems.map(({ part }) => part),
    )
    .with({ status: "idle" }, { status: "ended" }, () => [])
    .exhaustive();

export const summarize = (now: Status): Summary => ({
  status: now.status,
  names: listNames(now),
});
