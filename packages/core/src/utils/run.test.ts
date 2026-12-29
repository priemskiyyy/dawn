import { once } from "node:events";
import { Agent, createServer } from "node:http";
import { connect } from "node:net";
import type { LookupFunction } from "node:net";
import { createMockPart } from "src/testing/createMockPart";
import { ask } from "src/utils/ask.fixture";
import { bundle } from "src/utils/bundle.fixture";
import { Dawn } from "src/utils/Dawn";
import { findPort } from "src/utils/findPort.fixture";
import { hang } from "src/utils/hang.fixture";
import { run } from "src/utils/run";
import { spawnServer } from "src/utils/spawnServer.fixture";
import { beforeAll, describe, expect, test, vi } from "vitest";

const files = { server: "" };

beforeAll(async () => {
  files.server = await bundle("packages/core/src/utils/server.fixture.ts");
});

const serve = async (wrong: string) => {
  const port = await findPort();

  return { port, ...spawnServer(files.server, [wrong, `${port}`]) };
};

const READY = /^ready in \d+ ms, without offers$/;

describe("a server that is asked to stop", () => {
  test("answers what it has begun, takes nothing new, and closes the database last", async () => {
    const { port, says, kill, gone, lines } = await serve("nothing");
    const agent = new Agent({ keepAlive: true });

    await says("ready in");
    expect(await ask(port, "/health")).toBe("ready");

    const slow = ask(port, "/", agent);

    await says("somebody asks");
    kill("SIGTERM");
    await says("SIGTERM");
    // The second one is for whoever comes in the moment in which it closes. Node has two sentences for that, and one code.
    await expect(ask(port, "/health")).rejects.toHaveProperty(
      "code",
      expect.stringMatching(/^(?:ECONNREFUSED|ECONNRESET)$/),
    );
    expect(await slow).toBe("answered with a database");
    expect(await gone).toBe(0);
    expect(lines()).toEqual([
      expect.stringMatching(READY),
      "offers did not start: Error: no offers today",
      "somebody asks",
      "SIGTERM, so it ends",
      "jobs closed",
      "db closed",
    ]);
    agent.destroy();
  });

  test("does not wait for a browser that keeps its connection and asks nothing", async () => {
    const { port, says, kill, gone } = await serve("nothing");
    const agent = new Agent({ keepAlive: true });

    await says("ready in");
    await ask(port, "/health", agent);

    const before = performance.now();

    kill("SIGINT");
    expect(await gone).toBe(0);
    expect(performance.now() - before).toBeLessThan(900);
    agent.destroy();
  });

  test("names what hangs, closes the rest, and goes with 1", async () => {
    const { says, kill, gone, lines } = await serve("a job hangs");

    await says("ready in");
    kill("SIGTERM");
    expect(await gone).toBe(1);
    expect(lines().slice(2)).toEqual([
      "SIGTERM, so it ends",
      "db closed",
      'jobs did not end well: Error: Dawn: "jobs" did not end within 1s.',
      'db did not end well: Error: Dawn: "db" did not end within 1s, waiting for "jobs".',
    ]);
  });

  test("can ask for that itself, and goes with the code that it chose", async () => {
    const { gone, lines } = await serve("it gives up");

    expect(await gone).toBe(3);
    expect(lines().slice(2)).toEqual([
      "SIGTERM, so it ends",
      "jobs closed",
      "db closed",
    ]);
  });

  test("goes at once when it is asked twice", async () => {
    const { says, kill, gone, lines } = await serve("a job hangs");

    await says("ready in");
    kill("SIGINT");
    await says("SIGINT");
    kill("SIGINT");
    expect(await gone).toBe(1);
    expect(lines().slice(2)).toEqual([
      "SIGINT, so it ends",
      "SIGINT while it ends, so it goes now",
    ]);
  });

  test("closes what is up while something still starts, and names that", async () => {
    const { says, kill, gone, lines } = await serve("a start hangs");

    await says("cache starts");
    kill("SIGTERM");
    expect(await gone).toBe(1);
    expect(lines()).toEqual([
      "cache starts",
      "SIGTERM, so it ends",
      "jobs closed",
      "db closed",
      'cache did not end well: Error: Dawn: "cache" did not end, because its start is not over.',
    ]);
  });
});

describe("a server that cannot start", () => {
  test("says which part and why, and goes with 1", async () => {
    const { gone, lines } = await serve("no database");

    expect(await gone).toBe(1);
    expect(lines()).toEqual([
      "db did not start: Error: nobody answers",
      "failed, so it ends",
    ]);
  });

  test("closes what is up when its port is taken", async () => {
    const other = createServer().listen(0);

    await once(other, "listening");

    const address = other.address();

    if (address === null || typeof address === "string") {
      throw new Error("The server has no port.");
    }

    const { gone, lines } = spawnServer(files.server, [
      "nothing",
      `${address.port}`,
    ]);

    expect(await gone).toBe(1);
    expect(lines()).toEqual([
      expect.stringMatching(
        /^http did not start: Error: listen EADDRINUSE: address already in use/,
      ),
      "failed, so it ends",
      "jobs closed",
      "db closed",
    ]);
    other.close();
  });
});

describe("in this process", () => {
  /** Nothing in here may end the test runner. */
  const watch = () => {
    const signals = new Map<string | symbol, () => void>();
    const said: string[] = [];

    vi.spyOn(process, "on").mockImplementation((signal, listener) => {
      signals.set(signal, listener);

      return process;
    });

    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("The process is gone.");
    });

    return {
      said,
      exit,
      signals,
      say: (line: string) => {
        said.push(line);
      },
    };
  };

  test("a time that is none is refused before anything starts", async () => {
    const start = vi.fn();
    const { signals } = watch();
    const app = new Dawn({ parts: { db: { part: { start } } } });

    await expect(run(app, { within: "-5s" })).rejects.toThrow(
      'Dawn: "-5s" is no time. Write "2s", "12h" or "7d", at most 24 days.',
    );
    expect(start).not.toHaveBeenCalled();
    expect(signals.size).toBe(0);
  });

  test("goes with 0 when it is asked, and with 1 when it is asked again", async () => {
    const { said, say, signals, exit } = watch();
    const dispose = vi.fn();

    await run(new Dawn({ parts: { db: { part: { dispose } } } }), { say });
    expect([...signals.keys()]).toEqual(["SIGTERM", "SIGINT"]);
    expect(said).toEqual([expect.stringMatching(/^ready in \d+ ms$/)]);
    expect(exit).not.toHaveBeenCalled();

    signals.get("SIGTERM")?.();
    expect(signals.get("SIGINT")).toThrow("The process is gone.");
    expect(exit).toHaveBeenLastCalledWith(1);
    await vi.waitFor(() => {
      expect(exit).toHaveBeenLastCalledWith(undefined);
    });
    expect(dispose).toHaveBeenCalledOnce();
    expect(said.slice(1)).toEqual([
      "SIGTERM, so it ends",
      "SIGINT while it ends, so it goes now",
      "it could not go: Error: The process is gone.",
    ]);
  });

  test("goes with 1 when something did not end well, and says why", async () => {
    const { said, say, signals, exit } = watch();

    const dispose = () => {
      throw new Error("the file is gone");
    };

    await run(new Dawn({ parts: { db: { part: { dispose } } } }), { say });
    signals.get("SIGINT")?.();
    await vi.waitFor(() => {
      expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    });
    expect(said).toContain("db did not end well: Error: the file is gone");
  });

  test("goes on closing what is up when it is asked after a failed start, because that is the first time", async () => {
    const { said, say, signals, exit } = watch();
    const down = { tell: () => {} };

    const app = new Dawn({
      parts: {
        db: {
          part: {
            dispose: () =>
              new Promise<void>((resolve) => {
                down.tell = resolve;
              }),
          },
        },
        jobs: { part: { start: () => Promise.reject(new Error("no")) } },
      },
    });

    const running = run(app, { say });

    await vi.waitUntil(() => said.includes("failed, so it ends"));
    signals.get("SIGTERM")?.();
    expect(exit).not.toHaveBeenCalled();
    down.tell();
    await expect(running).rejects.toThrow("The process is gone.");
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(said).toEqual([
      "jobs did not start: Error: no",
      "failed, so it ends",
      "SIGTERM, and it ends already",
    ]);
  });

  test("never says that a server is ready that was asked to stop while it started", async () => {
    const { said, say, signals } = watch();
    const db = createMockPart();
    const running = run(new Dawn({ parts: { db: { part: db } } }), { say });

    signals.get("SIGTERM")?.();
    db.up();
    await expect(running).rejects.toThrow("The process is gone.");
    expect(said[0]).toBe("SIGTERM, so it ends");
    expect(db.disposes).toBe(1);
  });

  test("a log that breaks does not keep it from ending", async () => {
    const { signals, exit } = watch();
    const dispose = vi.fn();
    const complain = vi.spyOn(console, "error").mockImplementation(() => {});

    const say = () => {
      throw new Error("the log is full");
    };

    await run(new Dawn({ parts: { db: { part: { dispose } } } }), { say });
    signals.get("SIGTERM")?.();
    await vi.waitFor(() => {
      expect(exit).toHaveBeenCalledExactlyOnceWith(undefined);
    });
    expect(dispose).toHaveBeenCalledOnce();
    expect(complain).toHaveBeenCalledTimes(3);
  });

  test("says every address of a database where nobody answers", async () => {
    const { said, say, exit } = watch();

    const start = () =>
      new Promise((_, reject) => {
        // As `localhost` on a machine that has two addresses for it.
        const lookup: LookupFunction = (_name, _options, found) => {
          found(null, [
            { address: "127.0.0.1", family: 4 },
            { address: "::1", family: 6 },
          ]);
        };

        connect({ host: "db.test", port: 1, lookup }).once("error", reject);
      });

    await expect(
      run(new Dawn({ parts: { db: { part: { start } } } }), { say }),
    ).rejects.toThrow("The process is gone.");
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(said).toEqual([
      "db did not start: Error: connect ECONNREFUSED 127.0.0.1:1, Error: connect ECONNREFUSED ::1:1",
      "failed, so it ends",
    ]);
  });

  test("says how long the start took, and not what time it is", async () => {
    const { said, say } = watch();
    const began = performance.now();

    await run(new Dawn({ parts: {} }), { say });

    const [line = ""] = said;
    const length = Number.parseInt(line.replace("ready in ", ""), 10);

    expect(length).toBeLessThanOrEqual(performance.now() - began + 1);
  });

  test("says what it is ready without", async () => {
    const { said, say } = watch();

    const start = async () => {
      throw new Error("not today");
    };

    await run(
      new Dawn({
        parts: {
          db: { part: {} },
          flags: { part: { start }, optional: "1s" },
          offers: { part: { start }, optional: "1s" },
          reach: { part: { start: hang }, optional: "0s" },
        },
        onError: () => {},
      }),
      { say },
    );
    expect(said).toEqual([
      expect.stringMatching(
        /^ready in \d+ ms, without flags, without offers, without reach$/,
      ),
      "flags did not start: Error: not today",
      "offers did not start: Error: not today",
    ]);
  });

  test("says nothing when somebody else ended the app", async () => {
    const { said, say } = watch();
    const app = new Dawn({ parts: { db: { part: {} } } });

    await app.dispose();
    await run(app, { say });
    expect(said).toEqual([]);
  });
});
