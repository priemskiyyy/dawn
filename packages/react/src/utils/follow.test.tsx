// @vitest-environment jsdom
import { follow } from "@priemskiyyy/dawn";
import { act, cleanup, render } from "@testing-library/react";
import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { afterEach, expect, test } from "vitest";

afterEach(cleanup);

const createSession = () => {
  const listeners = new Set<() => void>();
  let user: string | null = null;

  return {
    get: () => user,
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    set: (next: string | null) => {
      user = next;

      for (const listener of listeners) {
        listener();
      }
    },
  };
};

test("the first screen of an account is reported with its name, and never with the last one", async () => {
  const session = createSession();
  const reported: string[] = [];
  const report: { user: string | null } = { user: null };

  const account = follow({
    source: session,
    id: (user) => user,
    each: (user) => ({
      start: () => {
        report.user = user;
      },
      dispose: () => {
        report.user = null;
      },
    }),
  });

  const Home = ({ user }: { user: string }) => {
    useLayoutEffect(() => {
      reported.push(`${user} is drawn, says ${report.user}`);
    }, [user]);

    useEffect(() => {
      reported.push(`${user} is there, says ${report.user}`);
    }, [user]);

    return <p>{user}</p>;
  };

  const Root = () => {
    const user = useSyncExternalStore(session.subscribe, session.get);

    if (user === null) {
      return <p>Sign in</p>;
    }

    return <Home key={user} user={user} />;
  };

  await account.start();
  render(<Root />);

  for (const user of ["ada", null, "bob", "eve"]) {
    // Not inside of `act` alone, because that draws only when all of it is over.
    session.set(user);
    await act(() => Promise.resolve());
  }

  expect(reported).toEqual([
    "ada is drawn, says ada",
    "ada is there, says ada",
    "bob is drawn, says bob",
    "bob is there, says bob",
    // Eve took the place of bob, without a sign out in between.
    "eve is drawn, says eve",
    "eve is there, says eve",
  ]);
});
