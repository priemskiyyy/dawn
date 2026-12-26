import { match } from "ts-pattern";
import { Dawn, follow, type Followed } from "src/index";

type UserId = string & { kind: "user" };

type SessionState =
  | { status: "restoring" }
  | { status: "signed-in"; session: { user: { id: UserId } } }
  | { status: "signed-out" };

declare const anchor: {
  session: {
    get: () => SessionState;
    subscribe: (listener: () => void) => () => void;
  };
};

declare const push: { login: (id: UserId) => Promise<void> };
declare const forget: (id: UserId) => Promise<void>;

const readUser = (state: SessionState) =>
  match(state)
    .with({ status: "signed-in" }, ({ session }) => session.user.id)
    .with({ status: "signed-out" }, () => null)
    .with({ status: "restoring" }, () => undefined)
    .exhaustive();

// The id keeps its brand on the whole way.
export const account: Followed<UserId> = follow({
  source: anchor.session,
  id: readUser,
  each: (id) => ({ start: () => push.login(id) }),
  left: (id) => forget(id),
});

export const app = new Dawn({
  parts: { account: { part: account } },
});

export const whole = follow({
  source: anchor.session,
  id: readUser,
  each: (id) =>
    new Dawn({ parts: { push: { part: { start: () => push.login(id) } } } }),
});

export const numbered = follow({
  source: { get: () => 7, subscribe: () => () => {} },
  // @ts-expect-error a number is no id
  id: (state) => state,
  each: () => ({}),
});

export const halfSource = follow({
  // @ts-expect-error nobody could hear that somebody signed out
  source: { get: () => "ada" },
  id: (state) => state,
  each: () => ({}),
});

declare const createTracker: (id: string) => {
  start: () => void;
  stop: () => void;
};

export const endless = follow({
  source: anchor.session,
  id: readUser,
  // @ts-expect-error nobody would stop the tracker of the last one
  each: (id) => createTracker(id),
});

export const empty = follow({
  source: anchor.session,
  id: readUser,
  each: () => ({}),
  nobody: () => push,
});

export const strangers = follow({
  source: anchor.session,
  id: readUser,
  each: () => ({}),
  // @ts-expect-error nobody is there, so nobody has an id
  nobody: (id: UserId) => forget(id),
});

export const stopped = follow({
  source: anchor.session,
  id: readUser,
  each: (id) => {
    const tracker = createTracker(id);

    return { start: tracker.start, dispose: tracker.stop };
  },
});
