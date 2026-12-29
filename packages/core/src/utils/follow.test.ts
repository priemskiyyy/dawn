import type { Followed } from "src/types/Followed";
import type { Part } from "src/types/Part";
import { ignore } from "src/utils/common/ignore";
import { wait } from "src/utils/common/wait";
import { createLab } from "src/utils/createLab.fixture";
import {
  createSession,
  type SessionState,
} from "src/utils/createSession.fixture";
import { Dawn } from "src/utils/Dawn";
import { follow } from "src/utils/follow";
import { hang } from "src/utils/hang.fixture";
import { readUser } from "src/utils/readUser.fixture";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
});

const createAccount = (
  first: SessionState,
  createPart?: (user: string, said: string[]) => Part,
  left?: () => Promise<void>,
) => {
  const source = createSession(first);
  const said: string[] = [];

  const part = follow({
    source,
    id: readUser,
    each: (user) =>
      createPart?.(user, said) ?? {
        start: () => said.push(`${user} in`),
        dispose: async () => {
          await Promise.resolve();
          said.push(`${user} out`);
        },
      },
    left: (user) => left?.() ?? said.push(`${user} left`),
    onError: (error) => said.push(String(error)),
  });

  return { source, said, part };
};

const createGate = () => {
  let open = () => {};

  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });

  return {
    promise,
    open: () => {
      open();
    },
  };
};

const breaks = (sentence: string) => () => {
  throw new Error(sentence);
};

describe("whoever asks what an account is", () => {
  test("hears each time that it is another one, or nobody", async () => {
    const { source, part } = createAccount({ status: "in", user: "ada" });
    const heard: (string | null)[] = [];

    const stop = part.subscribe(() => {
      heard.push(part.now());
    });

    await part.start();
    expect(heard).toEqual(["ada"]);
    source.set({ status: "in", user: "ada" });
    await part.flush();
    expect(heard).toEqual(["ada"]);
    source.set({ status: "in", user: "bob" });
    await part.flush();
    expect(heard).toEqual(["ada", null, "bob"]);
    stop();
    source.set({ status: "out" });
    await part.flush();
    expect(part.now()).toBeNull();
    expect(heard).toEqual(["ada", null, "bob"]);
  });

  test("hears nothing of somebody whose parts never came up", async () => {
    const { source, part } = createAccount(
      { status: "in", user: "ada" },
      () => ({ start: breaks("offline") }),
    );

    const listener = vi.fn();

    part.subscribe(listener);
    await part.start().catch(ignore);
    source.set({ status: "out" });
    await part.flush();
    expect(listener).not.toHaveBeenCalled();
  });

  test("breaks nothing when it breaks itself, and the same one can listen twice", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(ignore);
    const { part } = createAccount({ status: "in", user: "ada" });
    const listener = vi.fn();

    part.subscribe(breaks("no screen"));
    part.subscribe(listener);

    const stop = part.subscribe(listener);

    stop();
    await part.start();
    expect(part.now()).toBe("ada");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(said).toHaveBeenCalledTimes(1);
  });
});

describe("what is optional for somebody", () => {
  const createFlags = () => {
    const start = vi.fn(breaks("offline"));

    const inside = new Dawn({
      parts: { flags: { part: { start }, optional: "0s" } },
    });

    return { start, inside };
  };

  test("is tried once, also when the session answers as soon as somebody listens, as the stores of Svelte do", async () => {
    const { start, inside } = createFlags();

    const part = follow({
      source: {
        get: () => "ada",
        subscribe: (listener) => {
          listener();

          return ignore;
        },
      },
      id: (user) => user,
      each: () => inside,
    });

    await part.start();
    expect(start).toHaveBeenCalledTimes(1);
    await part.start();
    expect(start).toHaveBeenCalledTimes(2);
  });

  test("cannot be tried again when somebody else ended it, and that is said", async () => {
    const { inside } = createFlags();

    const { part, said } = createAccount(
      { status: "in", user: "ada" },
      () => inside,
    );

    await part.start();
    await inside.dispose();
    await part.start();
    expect(said).toEqual([
      "Error: Dawn: it ended already, and does not start again.",
    ]);
  });
});

describe("what belongs to an account", () => {
  test("starts and ends with it, one after the other, and the end of the app is no sign out", async () => {
    const { source, said, part } = createAccount({ status: "loading" });

    await part.start();
    expect(said).toEqual([]);
    source.set({ status: "in", user: "ada" });
    source.set({ status: "loading" });
    source.set({ status: "in", user: "ada" });
    await part.flush();
    source.set({ status: "in", user: "bob" });
    await part.flush();
    source.set({ status: "out" });
    await part.flush();
    source.set({ status: "in", user: "eve" });
    await part.flush();
    expect(part.now()).toBe("eve");
    await part.dispose();
    expect(part.now()).toBe(null);
    expect(said).toEqual([
      "ada in",
      "ada out",
      "ada left",
      "bob in",
      "bob out",
      "bob left",
      "eve in",
      "eve out",
    ]);
    expect(source.listeners.size).toBe(0);
  });

  test("starts and ends in the same moment, so that the first screen of the next one never has the name of the last one", async () => {
    const said: string[] = [];

    const name = (user: string) => ({
      start: () => said.push(`${user} in`),
      dispose: () => said.push(`${user} out`),
    });

    const ways: ((user: string) => Part)[] = [
      name,
      (user) =>
        new Dawn({
          parts: { name: { part: name(user) }, push: { part: {} } },
        }),
    ];

    for (const each of ways) {
      const source = createSession({ status: "out" });
      const part = follow({ source, id: readUser, each });

      await part.start();
      said.length = 0;
      // A screen that listens too is told after this, and nothing is awaited here.
      source.set({ status: "in", user: "ada" });
      expect(said).toEqual(["ada in"]);
      source.set({ status: "in", user: "bob" });
      expect(said).toEqual(["ada in", "ada out", "bob in"]);
    }
  });

  test("waits for its turn when a start itself signs somebody else in", async () => {
    const source = createSession({ status: "out" });
    const said: string[] = [];

    const part = follow({
      source,
      id: readUser,
      each: (user) => ({
        start: async () => {
          said.push(`${user} starts`);

          if (user === "guest") {
            source.set({ status: "in", user: "ada" });
          }

          await Promise.resolve();
          said.push(`${user} in`);
        },
        dispose: () => said.push(`${user} out`),
      }),
    });

    await part.start();
    source.set({ status: "in", user: "guest" });
    await part.flush();
    expect(said).toEqual([
      "guest starts",
      "guest in",
      "guest out",
      "ada starts",
      "ada in",
    ]);
  });

  test("is never started for whoever comes and goes while the last one ends", async () => {
    const { source, said, part } = createAccount({ status: "in", user: "ada" });

    await part.start();
    source.set({ status: "in", user: "bob" });
    source.set({ status: "in", user: "eve" });
    await part.flush();
    expect(said).toEqual(["ada in", "ada out", "ada left", "eve in"]);
  });

  test("is never started for whoever is gone when the last one ended", async () => {
    let letGo = () => {};

    const { source, said, part } = createAccount(
      { status: "in", user: "ada" },
      (user, all) => ({
        start: () => all.push(`${user} in`),
        dispose: () =>
          new Promise<void>((resolve) => {
            letGo = resolve;
          }),
      }),
    );

    await part.start();
    source.set({ status: "in", user: "bob" });

    for (let tick = 0; tick < 9; tick += 1) {
      await Promise.resolve();
    }

    source.set({ status: "out" });
    letGo();
    await part.flush();
    expect(said).toEqual(["ada in", "ada left"]);
    expect(part.now()).toBe(null);
  });

  test("that does not start is told, ended, and tried again when the session says something", async () => {
    let isDown = true;

    const { source, said, part } = createAccount(
      { status: "in", user: "ada" },
      (user, all) => ({
        start: () => {
          if (isDown) {
            throw new Error("down");
          }

          all.push(`${user} in`);
        },
        dispose: () => all.push(`${user} out`),
      }),
    );

    await expect(part.start()).rejects.toThrow("down");
    expect(part.now()).toBe(null);
    isDown = false;
    await part.start();
    expect(source.listeners.size).toBe(1);
    expect(said).toEqual(["ada out", "ada in"]);
    said.length = 0;
    isDown = true;
    source.set({ status: "in", user: "bob" });
    await part.flush();
    isDown = false;
    source.set({ status: "in", user: "bob" });
    await part.flush();
    expect(said).toEqual([
      "ada out",
      "ada left",
      "bob out",
      "Error: down",
      "bob in",
    ]);
  });

  test("is still on its way when somebody comes while the last one starts", async () => {
    const source = createSession({ status: "in", user: "ada" });

    const part = follow({
      source,
      id: readUser,
      each: (user) => ({
        start: async () => {
          await Promise.resolve();

          if (user === "ada") {
            source.set({ status: "in", user: "bob" });
          }
        },
      }),
    });

    const start = part.start();

    await part.flush();
    await start;
    expect(part.now()).toBe("bob");
  });

  test("says goodbye also to somebody whose parts never started", async () => {
    const { source, said, part } = createAccount(
      { status: "in", user: "ada" },
      () => ({ start: breaks("down") }),
    );

    await expect(part.start()).rejects.toThrow("down");
    source.set({ status: "out" });
    await part.flush();
    expect(said).toEqual(["ada left"]);
  });

  test("starts again after an end", async () => {
    const { source, said, part } = createAccount({ status: "in", user: "ada" });

    await part.start();
    await part.dispose();
    await part.start();
    expect(source.listeners.size).toBe(1);
    expect(said).toEqual(["ada in", "ada out", "ada in"]);
  });

  test("that starts again while it still ends was never signed out", async () => {
    const ends: (() => void)[] = [];

    const { source, said, part } = createAccount(
      { status: "in", user: "ada" },
      (user, says) => ({
        start: () => says.push(`${user} in`),
        dispose: () =>
          new Promise<void>((resolve) => {
            ends.push(() => {
              says.push(`${user} out`);
              resolve();
            });
          }),
      }),
    );

    const endWhile = async (change: () => void) => {
      const end = part.dispose();

      await vi.waitUntil(() => ends.length > 0);

      const start = part.start();

      change();
      ends.pop()?.();
      await Promise.all([end, start]);
    };

    await part.start();
    await endWhile(() => {});
    expect(said).toEqual(["ada in", "ada out", "ada in"]);
    said.length = 0;
    // This time somebody else is there when it is up again, so ada did leave.
    await endWhile(() => {
      source.set({ status: "in", user: "bob" });
    });
    await part.flush();
    expect(said).toEqual(["ada out", "ada left", "bob in"]);
  });

  test("whoever signs out right before the end of the app did leave, and nobody new is started for a moment", async () => {
    const { source, said, part } = createAccount({ status: "in", user: "ada" });

    await part.start();
    source.set({ status: "out" });
    await part.dispose();
    expect(said).toEqual(["ada in", "ada out", "ada left"]);
    said.length = 0;
    source.set({ status: "in", user: "bob" });
    await part.start();
    source.set({ status: "in", user: "eve" });
    await part.dispose();
    expect(said).toEqual(["bob in", "bob out", "bob left"]);
    said.length = 0;
    await part.start();
    // Only a new token, for the same person.
    source.set({ status: "in", user: "eve" });
    await part.dispose();
    expect(said).toEqual(["eve in", "eve out"]);
    // Nobody listens any more.
    await part.dispose();
    expect(said).toHaveLength(2);
  });

  test("whose session says something while it still starts is not signed out by the end of the app", async () => {
    const { promise, open } = createGate();

    const { source, said, part } = createAccount(
      { status: "in", user: "ada" },
      (user, says) => ({
        start: async () => {
          await promise;
          says.push(`${user} in`);
        },
        dispose: () => says.push(`${user} out`),
      }),
    );

    const start = part.start();

    // Only a new token, for the same person. It waits for the start, and the app ends before its turn.
    source.set({ status: "in", user: "ada" });

    const end = part.dispose();

    open();
    await Promise.all([start, end]);
    expect(said).toEqual(["ada in", "ada out"]);
  });

  test("says goodbye at whatever moment the next one comes", async () => {
    for (let moment = 0; moment < 12; moment += 1) {
      const { source, said, part } = createAccount(
        { status: "in", user: "ada" },
        (user, says) => ({
          start: () => {
            if (user === "ada") {
              throw new Error("down");
            }

            says.push(`${user} in`);
          },
        }),
      );

      await expect(part.start()).rejects.toThrow("down");

      // Ada is down again, or bob is here already.
      const again = Promise.allSettled([part.start()]);

      for (let passed = 0; passed < moment; passed += 1) {
        await Promise.resolve();
      }

      source.set({ status: "in", user: "bob" });
      await again;
      await part.flush();
      expect(said, `after ${moment} moments`).toEqual(["ada left", "bob in"]);
    }
  });

  test("can be a whole Dawn inside of the app", async () => {
    const source = createSession({ status: "in", user: "ada" });
    const { base, pass, takes, said, errors } = createLab();
    let isDown = true;

    const account = follow({
      source,
      id: readUser,
      each: (user) =>
        new Dawn({
          ...base,
          parts: {
            inbox: {
              part: {
                start: () => {
                  if (isDown) {
                    throw new Error("down");
                  }

                  said.push(`inbox ${user}`);
                },
                dispose: () => said.push(`inbox ${user} down`),
              },
            },
            push: { part: takes(`push ${user}`, 1), needs: ["inbox"] },
          },
        }),
    });

    const app = new Dawn({
      ...base,
      parts: {
        session: { part: takes("session", 1) },
        account: { part: account, needs: ["session"] },
      },
    });

    const start = app.start();

    await pass(5);
    expect(await start).toEqual({
      status: "failed",
      problems: [{ part: "account", error: new Error("down") }],
    });
    isDown = false;

    const again = app.start();

    await pass(5);
    expect((await again).status).toBe("ready");
    source.set({ status: "in", user: "bob" });
    await pass(5);

    const end = app.dispose();

    await pass(5);
    expect(await end).toEqual([]);
    expect(errors).toEqual([
      "inbox start: Error: down",
      "account start: Error: down",
    ]);
    expect(said).toEqual([
      "session starts",
      "session up",
      "inbox ada",
      "push ada starts",
      "push ada up",
      "push ada down",
      "inbox ada down",
      "inbox bob",
      "push bob starts",
      "push bob up",
      "push bob down",
      "inbox bob down",
      "session down",
    ]);
  });

  test.each([
    ["whose end hangs", { dispose: hang }, undefined],
    ["whose start hangs", { start: hang }, undefined],
    ["that is cleaned up for ever", {}, hang],
    ["that hangs, and is cleaned up for ever", { dispose: hang }, hang],
  ])(
    "waits for nobody once the app around it gave up on an account %s",
    async (_, mine, left) => {
      vi.useFakeTimers();

      const { source, part, said } = createAccount(
        { status: "in", user: "ada" },
        () => mine,
        left,
      );

      const app = new Dawn({
        parts: { account: { part, optional: "0s", endsWithin: "200ms" } },
        onError: ignore,
      });

      await app.start();
      source.set({ status: "out" });

      const end = app.dispose();

      await vi.advanceTimersByTimeAsync(200);
      expect(await end).toHaveLength(1);
      expect(vi.getTimerCount()).toBe(0);
      // The disk is cleaned all the same, and the app has named the account already.
      expect(said).toEqual(left === hang ? [] : ["ada left"]);
      vi.useRealTimers();
    },
  );

  test("is patient again in the next app, whatever the last one gave up on", async () => {
    vi.useFakeTimers();

    const { source, part, said } = createAccount(
      { status: "in", user: "ada" },
      (user, told) => ({
        dispose: async () => {
          await new Promise((resolve) => {
            setTimeout(resolve, 1_000);
          });

          told.push(`${user} out`);
        },
      }),
    );

    const createApp = () =>
      new Dawn({
        parts: { account: { part, endsWithin: "200ms" } },
        onError: ignore,
      });

    const first = createApp();

    await first.start();

    const end = first.dispose();

    await vi.advanceTimersByTimeAsync(1_000);
    expect(await end).toHaveLength(1);
    expect(said).toEqual(["ada out"]);

    await createApp().start();
    source.set({ status: "out" });
    await vi.advanceTimersByTimeAsync(999);
    expect(said).toEqual(["ada out"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(said).toEqual(["ada out", "ada out", "ada left"]);
    vi.useRealTimers();
  });

  test("lets the next app in, whatever still hangs from the last one", async () => {
    vi.useFakeTimers();

    const { part, said } = createAccount(
      { status: "in", user: "ada" },
      (user, told) => ({
        start: () => told.push(`${user} in`),
        dispose: hang,
      }),
    );

    const createApp = () =>
      new Dawn({
        parts: { account: { part, optional: "0s", endsWithin: "200ms" } },
        onError: ignore,
      });

    const first = createApp();

    await first.start();

    // Both ends come one after the other, and the second one begins when nobody waits any more.
    const end = first.dispose();
    const again = part.dispose();

    await vi.advanceTimersByTimeAsync(200);
    expect(await end).toHaveLength(1);
    await again;
    await createApp().start();
    expect(said).toEqual(["ada in", "ada in"]);
    vi.useRealTimers();
  });

  test("lets the next app in, whatever still cleans up after the last one", async () => {
    vi.useFakeTimers();

    const { source, part, said } = createAccount(
      { status: "in", user: "ada" },
      (user, told) => ({
        start: () => told.push(`${user} in`),
        dispose: hang,
      }),
      hang,
    );

    const createApp = () =>
      new Dawn({
        parts: { account: { part, optional: "0s", endsWithin: "200ms" } },
        onError: ignore,
      });

    const first = createApp();

    await first.start();
    source.set({ status: "out" });

    const end = first.dispose();

    await vi.advanceTimersByTimeAsync(200);
    expect(await end).toHaveLength(1);
    source.set({ status: "in", user: "bob" });
    await createApp().start();
    await part.flush();
    expect(said).toEqual(["ada in", "bob in"]);
    vi.useRealTimers();
  });

  test.each([
    ["somebody else is there", { status: "in", user: "bob" }],
    ["nobody is there", { status: "out" }],
  ] satisfies [string, SessionState][])(
    "says that its start failed, also when %s before anybody hears of it",
    async (_, next) => {
      const gate = createGate();

      const { source, part, said } = createAccount(
        { status: "in", user: "ada" },
        (user) => {
          if (user === "bob") {
            return {};
          }

          return {
            start: breaks("no push today"),
            dispose: () => gate.promise,
          };
        },
      );

      const app = new Dawn({
        parts: { account: { part } },
        onError: ({ part: name, error, during }) =>
          said.push(`${during} ${name}: ${String(error)}`),
      });

      const start = app.start();

      source.set(next);
      gate.open();
      expect(await start).toEqual({ status: "ready", without: [] });
      await part.flush();
      expect(said).toEqual(["ada left", "start account: Error: no push today"]);
    },
  );

  test("says that its start failed, also when the app gives up on what follows", async () => {
    vi.useFakeTimers();

    const { part, said } = createAccount({ status: "in", user: "ada" }, () => ({
      start: breaks("no push today"),
      dispose: hang,
    }));

    const app = new Dawn({
      parts: { account: { part, optional: "0s", endsWithin: "200ms" } },
      onError: ignore,
    });

    await app.start();

    const end = app.dispose();

    await vi.advanceTimersByTimeAsync(200);
    expect(await end).toHaveLength(1);
    expect(said).toEqual(["Error: no push today"]);
    vi.useRealTimers();
  });

  test("says that its start failed, also when the app ends meanwhile", async () => {
    const gate = createGate();

    const { part, said } = createAccount({ status: "in", user: "ada" }, () => ({
      start: async () => {
        await gate.promise;
        throw new Error("no push today");
      },
    }));

    const app = new Dawn({ parts: { account: { part } }, onError: ignore });
    const start = app.start();
    const end = app.dispose();

    gate.open();
    expect(await end).toEqual([]);
    await start;
    expect(said).toEqual(["Error: no push today"]);
  });

  test("is heard once more when it breaks after its time, and so is what cleans up after somebody", async () => {
    vi.useFakeTimers();

    const breaksLate = (sentence: string) => async () => {
      await wait(11_000);
      throw new Error(sentence);
    };

    const { source, part, said } = createAccount(
      { status: "in", user: "ada" },
      () => ({ dispose: breaksLate("the socket is gone") }),
      breaksLate("the disk is gone"),
    );

    await part.start();
    source.set({ status: "out" });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(said).toEqual([
      "Error: Dawn: what belongs to an account did not end within 10s.",
      "Error: the socket is gone",
      "Error: Dawn: what cleans up after an account did not end within 10s.",
      "Error: the disk is gone",
    ]);
    vi.useRealTimers();
  });

  test("is named by the app when it does not end well, and so is what cleans up after somebody", async () => {
    const source = createSession({ status: "in", user: "ada" });
    const heard: string[] = [];

    const account = follow({
      source,
      id: readUser,
      each: () => ({ dispose: breaks("the socket is gone") }),
      left: breaks("the disk is gone"),
      onError: (error) => heard.push(String(error)),
    });

    const app = new Dawn({ parts: { account: { part: account } } });

    await app.start();
    // They signed out, and nobody said so before the end.
    source.listeners.clear();
    source.set({ status: "out" });
    expect(await app.dispose()).toEqual([
      { part: "account", error: new Error("the socket is gone") },
      { part: "account", error: new Error("the disk is gone") },
    ]);
    expect(heard).toEqual([
      "Error: the socket is gone",
      "Error: the disk is gone",
    ]);
  });

  test("can be a Dawn that is told to go in the middle of its start and starts again at once, also when the session gives back the same function every time", async () => {
    const { base, pass, takes, said } = createLab();
    const errors: string[] = [];

    const nothing = () => {};

    const account = follow({
      source: { get: () => "ada", subscribe: () => nothing },
      id: (user) => user,
      each: () =>
        new Dawn({ ...base, parts: { push: { part: takes("push", 5) } } }),
      onError: (error) => errors.push(String(error)),
    });

    const first = account.start();

    await pass(1);

    const end = account.dispose();
    const again = account.start();

    await pass(20);
    await Promise.all([first, end, again]);
    expect(said).toEqual([
      "push starts",
      "push up",
      "push down",
      "push starts",
      "push up",
    ]);
    expect(errors).toEqual([]);
  });

  test("can be a Dawn that is told to go in the middle of its start, and somebody whose parts fail later is told", async () => {
    const { base, pass, takes } = createLab();
    const source = createSession({ status: "in", user: "ada" });
    const errors: string[] = [];

    const account = follow({
      source,
      id: readUser,
      each: (user) =>
        new Dawn({
          ...base,
          parts: {
            push: {
              part: user === "ada" ? takes("push", 5) : { start: breaks(user) },
            },
          },
        }),
      onError: (error) => errors.push(String(error)),
    });

    const first = account.start();

    await pass(1);

    const end = account.dispose();
    const again = account.start();

    await pass(20);
    await Promise.all([first, end, again]);
    source.set({ status: "in", user: "bob" });
    await account.flush();
    expect(errors).toEqual(["Error: bob"]);
  });

  test("can be a Dawn that is up when the app ends, and what fails after the next start is a failure", async () => {
    const source = createSession({ status: "in", user: "ada" });
    const errors: string[] = [];

    const account = follow({
      source,
      id: readUser,
      each: (user) =>
        new Dawn({
          parts: {
            push: { part: user === "ada" ? {} : { start: breaks(user) } },
          },
          onError: () => {},
        }),
      onError: (error) => errors.push(String(error)),
    });

    await account.start();
    await account.dispose();
    source.set({ status: "in", user: "bob" });
    await expect(account.start()).rejects.toThrow("bob");
    expect(errors).toEqual([]);
  });

  describe("that hangs", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    const never = () => new Promise<void>(() => {});

    test("at its end keeps nobody out for longer than ten seconds", async () => {
      const { source, said, part } = createAccount(
        { status: "in", user: "ada" },
        (user, says) => ({
          start: () => says.push(`${user} in`),
          dispose: never,
        }),
      );

      await part.start();
      source.set({ status: "in", user: "bob" });
      await vi.advanceTimersByTimeAsync(9_999);
      expect(said).toEqual(["ada in"]);
      await vi.advanceTimersByTimeAsync(1);
      expect(said).toEqual([
        "ada in",
        "Error: Dawn: what belongs to an account did not end within 10s.",
        "ada left",
        "bob in",
      ]);
    });

    test("in its goodbye keeps nobody out for longer than ten seconds either", async () => {
      const source = createSession({ status: "in", user: "ada" });
      const said: string[] = [];

      const part = follow({
        source,
        id: readUser,
        each: (user) => ({ start: () => said.push(`${user} in`) }),
        left: never,
        onError: (error) => said.push(String(error)),
      });

      await part.start();
      source.set({ status: "in", user: "bob" });
      await vi.advanceTimersByTimeAsync(9_999);
      expect(said).toEqual(["ada in"]);
      await vi.advanceTimersByTimeAsync(1);
      expect(said).toEqual([
        "ada in",
        "Error: Dawn: what cleans up after an account did not end within 10s.",
        "bob in",
      ]);
    });

    test("at its start has failed after ten seconds, and is told to go", async () => {
      const { source, said, part } = createAccount(
        { status: "in", user: "ada" },
        (user, says) => ({
          start: () => {
            if (user === "ada") {
              return never();
            }

            return says.push(`${user} in`);
          },
          dispose: () => says.push(`${user} out`),
        }),
      );

      const start = part.start();

      const refused = expect(start).rejects.toThrow(
        "Dawn: what belongs to an account did not start within 10s.",
      );

      await vi.advanceTimersByTimeAsync(9_999);
      source.set({ status: "in", user: "bob" });
      expect(said).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      await refused;
      await part.flush();
      expect(said).toEqual(["ada out", "ada left", "bob in"]);
    });

    test("has the whole time of the app when the app ends", async () => {
      const { said, part } = createAccount(
        { status: "in", user: "ada" },
        (user, says) => ({
          dispose: () =>
            new Promise<void>((resolve) => {
              setTimeout(() => {
                says.push(`${user} out`);
                resolve();
              }, 15_000);
            }),
        }),
      );

      const app = new Dawn({ parts: { account: { part } } });

      await app.start();

      const end = app.dispose("25s").then((problems) => {
        said.push(`the app is over with ${problems.length} problems`);
      });

      await vi.advanceTimersByTimeAsync(15_000);
      await end;
      expect(said).toEqual(["ada out", "the app is over with 0 problems"]);
    });

    test("leaves no timer behind when it does not hang", async () => {
      const { source, part } = createAccount({ status: "in", user: "ada" });

      await part.start();
      source.set({ status: "out" });
      await part.flush();
      await part.dispose();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe("that is not there when the app starts", () => {
    const createEmpty = (first: SessionState, nobody: () => unknown) => {
      const source = createSession(first);
      const said: string[] = [];

      const part = follow({
        source,
        id: readUser,
        each: (user) => ({ start: () => said.push(`${user} in`) }),
        left: (user) => said.push(`${user} left`),
        nobody: () => {
          said.push("nobody");

          return nobody();
        },
        onError: (error) => said.push(String(error)),
      });

      return { source, said, part };
    };

    test("is said once, for what an earlier run left behind", async () => {
      const { source, said, part } = createEmpty({ status: "out" }, () => {});

      await part.start();
      expect(said).toEqual(["nobody"]);
      source.set({ status: "loading" });
      source.set({ status: "out" });
      await part.flush();
      source.set({ status: "in", user: "ada" });
      await part.flush();
      source.set({ status: "out" });
      await part.flush();
      // Of ada, `left` knows.
      expect(said).toEqual(["nobody", "ada in", "ada left"]);
    });

    test("is said when it is known, and not while the session is still read", async () => {
      const { source, said, part } = createEmpty(
        { status: "loading" },
        () => {},
      );

      await part.start();
      expect(said).toEqual([]);
      source.set({ status: "out" });
      await part.flush();
      expect(said).toEqual(["nobody"]);
    });

    test("is not said when somebody was there, also after another start", async () => {
      const { source, said, part } = createEmpty(
        { status: "in", user: "ada" },
        () => {},
      );

      await part.start();
      await part.dispose();
      source.set({ status: "out" });
      await part.start();
      expect(said).toEqual(["ada in", "ada left"]);
      await part.dispose();
      await part.start();
      expect(said).toEqual(["ada in", "ada left", "nobody"]);
    });

    test("is not said of somebody who is still there when the app starts again at once", async () => {
      const { source, said, part } = createEmpty(
        { status: "in", user: "ada" },
        () => {},
      );

      await part.start();
      // The second one still waits for its turn when the app is asked to start again.
      source.set({ status: "in", user: "ada" });
      source.set({ status: "in", user: "ada" });
      await Promise.all([part.dispose(), part.start()]);
      expect(said).toEqual(["ada in", "ada in"]);
    });

    test("is not said while somebody is, also when the session itself starts it again in the middle of an end", async () => {
      const said: string[] = [];
      const answers: Promise<void>[] = [];

      const part: Followed<string> = follow({
        source: {
          get: () => "ada",
          subscribe: () => () => {
            if (answers.length === 0) {
              answers.push(part.start());
            }
          },
        },
        id: (user) => user,
        each: (user) => ({ start: () => said.push(`${user} in`) }),
        nobody: () => said.push("nobody"),
      });

      await part.start();
      await part.dispose();
      await Promise.all(answers);
      expect(said).toEqual(["ada in"]);
      await part.dispose();
    });

    test("does not keep the app closed when the cleaning breaks", async () => {
      const { said, part } = createEmpty({ status: "out" }, breaks("disk"));

      await part.start();
      expect(said).toEqual(["nobody", "Error: disk"]);
    });
  });

  describe("that has several parts", () => {
    const createParts = (
      user: string,
      said: string[],
      { isSlow }: { isSlow: boolean } = { isSlow: false },
    ) => {
      const { promise, open } = createGate();

      const part = new Dawn({
        parts: {
          name: {
            part: {
              start: () => said.push(`${user} in`),
              dispose: () => said.push(`${user} out`),
            },
          },
          push: { part: {}, needs: ["name"] },
          messages: {
            part: {
              start: () => {
                if (!isSlow) {
                  return undefined;
                }

                return promise;
              },
              dispose: () => said.push(`${user} says bye`),
            },
          },
          music: {
            part: { start: () => said.push(`${user} has music`) },
            needs: ["messages"],
          },
        },
      });

      return { part, open };
    };

    test("changes in the same moment too, also when one of them needs another one", async () => {
      const { source, said, part } = createAccount(
        { status: "in", user: "ada" },
        (user, words) => createParts(user, words).part,
      );

      const answer = part.start();

      source.set({ status: "in", user: "bob" });
      expect(said).toEqual([
        "ada in",
        "ada has music",
        "ada says bye",
        "ada out",
        "ada left",
        "bob in",
        "bob has music",
      ]);
      await answer;
      await part.dispose();
    });

    test("is told in the middle of its start that somebody else is there, begins nothing more, and is no failure", async () => {
      const said: string[] = [];
      const ada = createParts("ada", said, { isSlow: true });
      const source = createSession({ status: "in", user: "ada" });

      const part = follow({
        source,
        id: readUser,
        each: (user) => {
          if (user === "ada") {
            return ada.part;
          }

          return createParts(user, said).part;
        },
        left: (user) => said.push(`${user} left`),
        onError: (error) => said.push(String(error)),
      });

      const answer = part.start();

      // Nobody is somebody else, and whoever is not known yet is not.
      source.set({ status: "loading" });
      expect(said).toEqual(["ada in"]);
      source.set({ status: "out" });
      expect(said).toEqual(["ada in", "ada out"]);
      source.set({ status: "in", user: "bob" });
      ada.open();
      await answer;
      await part.flush();
      expect(said).toEqual([
        "ada in",
        "ada out",
        "ada says bye",
        "ada left",
        "bob in",
        "bob has music",
      ]);
      expect(part.now()).toBe("bob");
      await part.dispose();
    });

    test("starts from the beginning when it was told to go and is there after all", async () => {
      const said: string[] = [];
      const source = createSession({ status: "in", user: "ada" });

      const { promise, open } = createGate();
      let isFirst = true;

      const part = follow({
        source,
        id: readUser,
        each: () =>
          new Dawn({
            parts: {
              name: {
                part: {
                  start: () => {
                    said.push("in");

                    if (isFirst) {
                      isFirst = false;

                      return promise;
                    }

                    return undefined;
                  },
                  dispose: () => said.push("out"),
                },
              },
            },
          }),
        onError: (error) => said.push(String(error)),
      });

      const answer = part.start();

      source.set({ status: "out" });
      source.set({ status: "in", user: "ada" });
      open();
      await answer;
      await part.flush();
      expect(said).toEqual(["in", "out", "in"]);
      expect(part.now()).toBe("ada");
      await part.dispose();
    });
  });

  test("starts from the beginning at whatever moment of its start it was told to go", async () => {
    for (let moment = 0; moment < 20; moment += 1) {
      const said: string[] = [];
      const source = createSession({ status: "in", user: "ada" });

      const part = follow({
        source,
        id: readUser,
        each: (user) =>
          new Dawn({
            parts: {
              name: {
                part: {
                  start: async () => {
                    await Promise.resolve();
                    said.push(`${user} in`);
                  },
                  dispose: () => said.push(`${user} out`),
                },
              },
            },
          }),
      });

      const start = part.start();

      for (let passed = 0; passed < moment; passed += 1) {
        await Promise.resolve();
      }

      source.set({ status: "out" });
      source.set({ status: "in", user: "ada" });
      await start;
      await part.flush();
      // Or she was up already, and stayed.
      expect(said.at(-1), `after ${moment} moments`).toBe("ada in");
      expect(part.now()).toBe("ada");
      await part.dispose();
    }
  });

  describe("inside of an app", () => {
    const createSignedIn = (user: string): SessionState => ({
      status: "in",
      user,
    });

    const signedOut: SessionState = { status: "out" };
    const loading: SessionState = { status: "loading" };

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test.each([
      {
        when: "somebody else was there for a moment",
        pause: 3,
        moments: [[createSignedIn("bob"), signedOut]],
      },
      {
        when: "the session is read again meanwhile",
        pause: 20,
        moments: [[signedOut, loading], [signedOut]],
      },
      {
        when: "somebody else was there while the last one was cleaned up after",
        pause: 3,
        moments: [[createSignedIn("bob")], [signedOut]],
      },
    ])(
      "is as it should be once nobody is there, also when $when",
      async ({ moments, pause }) => {
        const source = createSession(createSignedIn("ada"));

        const account = follow({
          source,
          id: readUser,
          each: () => ({ start: breaks("down") }),
          left: () => wait(10),
          onError: ignore,
        });

        const app = new Dawn({
          parts: { account: { part: account } },
          onError: ignore,
        });

        expect((await app.start()).status).toBe("failed");

        for (const moment of moments) {
          moment.forEach(source.set);
          await vi.advanceTimersByTimeAsync(pause);
        }

        await vi.advanceTimersByTimeAsync(50);
        expect(app.now().status).toBe("ready");
        await app.dispose();
      },
    );

    test("keeps nobody at the splash while it cleans up what an earlier run left, and lets nobody in before that", async () => {
      const said: string[] = [];
      const source = createSession(signedOut);

      const app = new Dawn({
        parts: {
          account: {
            part: follow({
              source,
              id: readUser,
              each: (user) => ({ start: () => said.push(`${user} in`) }),
              nobody: hang,
              onError: (error) => said.push(String(error)),
            }),
          },
        },
      });

      const start = app.start();

      expect(app.now().status).toBe("ready");
      await start;
      source.set(createSignedIn("ada"));
      await vi.advanceTimersByTimeAsync(9_999);
      expect(said).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      expect(said).toEqual([
        "Error: Dawn: what cleans up after an account did not end within 10s.",
        "ada in",
      ]);
      await app.dispose();
    });

    test.each(["subscribe", "get", "id", "each"])(
      "starts nobody and listens to nothing when the app ends in the middle of `%s`",
      async (place) => {
        const said: string[] = [];
        const source = createSession(createSignedIn("ada"));
        const answers: Promise<unknown>[] = [];
        let isReached = false;

        const reach = (where: string) => {
          if (where === place && !isReached) {
            isReached = true;
            answers.push(app.dispose());
          }
        };

        const app: Dawn = new Dawn({
          parts: {
            account: {
              part: follow({
                source: {
                  get: () => {
                    reach("get");

                    return source.get();
                  },
                  subscribe: (listener) => {
                    const stop = source.subscribe(listener);

                    reach("subscribe");

                    return stop;
                  },
                },
                id: (state) => {
                  reach("id");

                  return readUser(state);
                },
                each: (user) => {
                  reach("each");

                  return { start: () => said.push(`${user} in`) };
                },
              }),
            },
          },
        });

        const start = app.start();

        expect(await Promise.all(answers)).toEqual([[]]);
        await start;
        source.set(createSignedIn("bob"));
        await vi.advanceTimersByTimeAsync(50);
        expect(said).toEqual([]);
        expect(source.listeners.size).toBe(0);
      },
    );

    test("ends with it, and what it needs too, when the session does not let go", async () => {
      const said: string[] = [];

      const part = (name: string) => ({
        start: () => said.push(`${name} in`),
        dispose: () => said.push(`${name} out`),
      });

      const app = new Dawn({
        parts: {
          session: { part: part("session") },
          account: {
            part: follow({
              source: {
                get: () => "ada",
                subscribe: () => breaks("does not let go"),
              },
              id: (user) => user,
              each: part,
              onError: (error) => said.push(String(error)),
            }),
            needs: ["session"],
          },
        },
      });

      await app.start();
      await app.dispose();
      expect(said).toEqual([
        "session in",
        "ada in",
        "Error: does not let go",
        "ada out",
        "session out",
      ]);
    });
  });

  test("starts at once also when the session says nothing new first, or says so while somebody begins to listen", async () => {
    const { source, said, part } = createAccount({ status: "loading" });

    await part.start();
    source.set({ status: "loading" });
    source.set({ status: "in", user: "ada" });
    expect(said).toEqual(["ada in"]);
    await part.dispose();

    const other = follow({
      source: {
        get: () => "bob",
        subscribe: (listener) => {
          listener();

          return ignore;
        },
      },
      id: (user) => user,
      each: (user) => ({ start: () => said.push(`${user} in`) }),
    });

    const start = other.start();

    expect(said).toEqual(["ada in", "ada out", "bob in"]);
    await start;
    await other.dispose();
  });

  test("ends whoever came while it began to listen, when the app ends in the middle of that", async () => {
    const said: string[] = [];
    const ends: Promise<void>[] = [];

    const part: Followed<string> = follow({
      source: {
        get: () => "ada",
        subscribe: (listener) => {
          listener();
          ends.push(part.dispose());

          return ignore;
        },
      },
      id: (user) => user,
      each: (user) => ({
        start: () => said.push(`${user} in`),
        dispose: () => said.push(`${user} out`),
      }),
    });

    await part.start();
    await Promise.all(ends);
    expect(said).toEqual(["ada in", "ada out"]);
    expect(part.now()).toBe(null);
  });

  test("starts again when somebody asks for that from inside of an end", async () => {
    const said: string[] = [];
    const again: Promise<void>[] = [];

    const part: Followed<string> = follow({
      source: createSession({ status: "in", user: "ada" }),
      id: readUser,
      each: (user) =>
        new Dawn({
          parts: {
            name: {
              part: {
                start: () => said.push(`${user} in`),
                dispose: () => {
                  said.push(`${user} out`);

                  if (again.length === 0) {
                    again.push(part.start());
                  }
                },
              },
            },
          },
        }),
    });

    await part.start();
    await part.dispose();
    await Promise.all(again);
    expect(said).toEqual(["ada in", "ada out", "ada in"]);
    expect(part.now()).toBe("ada");
    await part.dispose();
  });

  test("says goodbye to nobody who is there, whatever waited before it started again", async () => {
    const said: string[] = [];
    const source = createSession({ status: "out" });

    const part = follow({
      source,
      id: readUser,
      each: (user) => ({
        start: () => said.push(`${user} in`),
        dispose: () => said.push(`${user} out`),
      }),
      left: (user) => said.push(`${user} left`),
      nobody: () => wait(5),
    });

    const answers = [part.start()];

    source.set({ status: "out" });
    source.set({ status: "out" });
    answers.push(part.dispose(), part.start());
    source.set({ status: "in", user: "ada" });
    await Promise.all(answers);
    await part.flush();
    expect(said).toEqual(["ada in"]);
    await part.dispose();
  });

  test("can be ended by whoever hears that nobody can be read", async () => {
    const said: string[] = [];
    const ends: Promise<void>[] = [];
    const source = createSession({ status: "out" });

    const part: Followed<string> = follow({
      source,
      id: (state) => {
        if (state.status === "loading") {
          throw new Error("no idea");
        }

        return readUser(state);
      },
      each: () => ({}),
      onError: (error) => {
        said.push(String(error));
        ends.push(part.dispose());
      },
    });

    await part.start();
    source.set({ status: "loading" });
    await part.flush();
    await Promise.all(ends);
    expect(said).toEqual(["Error: no idea", "Error: no idea"]);
    expect(source.listeners.size).toBe(0);
  });

  test("says only once that nobody can be read", async () => {
    const errors: string[] = [];
    const source = createSession({ status: "out" });

    const part = follow({
      source,
      id: (state) => {
        if (state.status === "loading") {
          throw new Error("no idea");
        }

        return readUser(state);
      },
      each: () => ({}),
      onError: (error) => errors.push(String(error)),
    });

    await part.start();
    source.set({ status: "loading" });
    await part.flush();
    expect(errors).toEqual(["Error: no idea"]);
    await part.dispose();
  });

  test("goes on when a source, a cleaning, an end or a reporter breaks", async () => {
    vi.spyOn(console, "error").mockReturnValue();

    const source = createSession({ status: "in", user: "ada" });
    const errors: string[] = [];

    const part = follow({
      source,
      id: (state) => {
        if (state.status === "loading") {
          throw new Error("id");
        }

        return readUser(state);
      },
      each: () => ({ dispose: breaks("end") }),
      left: breaks("left"),
      onError: (error) => {
        errors.push(String(error));
        throw new Error("reporter");
      },
    });

    await part.start();
    source.set({ status: "loading" });
    await part.flush();
    expect(part.now()).toBe("ada");
    source.set({ status: "in", user: "bob" });
    await part.flush();
    expect(part.now()).toBe("bob");
    expect(errors).toEqual(["Error: id", "Error: end", "Error: left"]);
  });

  test("tells the console when nobody else listens", async () => {
    const complained = vi.spyOn(console, "error").mockReturnValue();
    const source = createSession({ status: "out" });
    const down = new Error("down");

    const part = follow({
      source,
      id: readUser,
      each: () => ({ start: () => Promise.reject(down) }),
    });

    await part.start();
    source.set({ status: "in", user: "ada" });
    await part.flush();
    expect(complained).toHaveBeenCalledWith(
      "Dawn: what belongs to an account failed.",
      down,
    );
  });
});
