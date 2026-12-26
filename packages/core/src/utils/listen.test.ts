import { once } from "node:events";
import { Agent, createServer, type ServerResponse } from "node:http";
import { connect, createServer as createHttp2Server } from "node:http2";
import { createServer as createHttpsServer } from "node:https";
import {
  connect as connectNet,
  createServer as createNetServer,
} from "node:net";
import { text } from "node:stream/consumers";
import { connect as connectTls, type SecureContextOptions } from "node:tls";
import { ask } from "src/utils/ask.fixture";
import { findPort } from "src/utils/findPort.fixture";
import { listen } from "src/utils/listen";
import { expect, test, vi, type MockInstance } from "vitest";

test("is up when it listens, and down when the last request is answered", async () => {
  const port = await findPort();
  const answers: (() => void)[] = [];

  const server = createServer((_, response) => {
    answers.push(() => {
      response.end("late");
    });
  });

  const looked = vi.spyOn(server, "closeIdleConnections");
  const { start, dispose } = listen(server, port);
  const agent = new Agent({ keepAlive: true });

  await start();
  expect(server.listening).toBe(true);
  expect(server.listenerCount("error")).toBe(0);

  const answer = ask(port, "/", agent);
  const down = vi.fn();

  await vi.waitUntil(() => answers.length > 0);

  const end = dispose().then(() => {
    down();
  });

  await vi.waitUntil(() => looked.mock.calls.length > 2);
  expect(down).not.toHaveBeenCalled();
  answers[0]?.();
  expect(await answer).toBe("late");
  await end;
  agent.destroy();
});

test("a port that is taken is an error, and the next attempt can work", async () => {
  const port = await findPort();
  const other = createServer().listen(port);

  await once(other, "listening");

  const { start, dispose } = listen(createServer(), port);

  await expect(start()).rejects.toThrow("EADDRINUSE");
  other.close();
  await once(other, "close");
  await start();
  await dispose();
});

test("asks for its port only when it starts, because a part can have it", async () => {
  const settings = { port: 0 };
  const server = createServer();
  const { start, dispose } = listen(server, () => settings.port);

  settings.port = await findPort();
  await start();
  expect(server.address()).toMatchObject({ port: settings.port });
  await dispose();
});

test("listens only where you say", async () => {
  const port = await findPort();
  const server = createServer();
  const { start, dispose } = listen(server, { port, host: "127.0.0.1" });

  await start();
  expect(server.address()).toMatchObject({ address: "127.0.0.1", port });
  await dispose();
});

test("a port that nobody can read is an error, and the next attempt can work", async () => {
  const port = await findPort();
  let isRead = false;

  const { start, dispose } = listen(createServer(), () => {
    if (!isRead) {
      throw new Error("no settings");
    }

    return { port };
  });

  await expect(start()).rejects.toThrow("no settings");
  isRead = true;
  await start();
  await dispose();
});

test("a server that is closed already says so", async () => {
  await expect(listen(createServer(), 0).dispose()).rejects.toThrow(
    "Server is not running",
  );
});

test("closes at once what only waits, and not at its next look", async () => {
  const port = await findPort();
  const server = createServer();
  const { start, dispose } = listen(server, port);

  await start();
  connectNet(port);
  await once(server, "connection");
  // Nobody looks a second time.
  vi.spyOn(globalThis, "setInterval").mockReturnValue(setTimeout(() => {}, 0));
  await expect(dispose()).resolves.toBeUndefined();
});

test("takes a server that is none of HTTP", async () => {
  const { start, dispose } = listen(createNetServer(), 0);

  await start();
  await expect(dispose()).resolves.toBeUndefined();
});

test("does not wait for a browser that opened a connection to be quick, and never asked", async () => {
  const port = await findPort();
  const answers: (() => void)[] = [];

  const server = createServer((_, response) => {
    answers.push(() => {
      response.end("late");
    });
  });

  const { start, dispose } = listen(server, port);
  const opened = vi.fn();

  server.on("connection", opened);
  await start();

  const spare = connectNet(port);
  const answer = ask(port, "/");

  await vi.waitUntil(
    () => answers.length > 0 && opened.mock.calls.length === 2,
  );

  const end = dispose();

  await once(spare, "close");
  // Whoever asked is still answered.
  answers[0]?.();
  expect(await answer).toBe("late");
  await end;
});

test("does not wait for a browser that never asked with TLS either, where the greeting alone is a few bytes", async () => {
  const port = await findPort();
  const psk = Buffer.from("a key instead of a certificate");

  const secret = {
    ciphers: "PSK",
    maxVersion: "TLSv1.2",
  } satisfies SecureContextOptions;

  const server = createHttpsServer({ ...secret, pskCallback: () => psk });
  const { start, dispose } = listen(server, port);

  await start();

  const spare = connectTls({
    ...secret,
    port,
    pskCallback: () => ({ psk, identity: "browser" }),
    checkServerIdentity: () => undefined,
  });

  await Promise.all([
    once(spare, "secureConnect"),
    once(server, "secureConnection"),
  ]);
  await Promise.all([dispose(), once(spare, "close")]);
  expect(server.listening).toBe(false);
});

test("answers whoever asked, also where nobody counts what came in, as on Bun", async () => {
  const port = await findPort();
  const answers: (() => void)[] = [];

  const server = createServer((_, response) => {
    answers.push(() => {
      response.end("late");
    });
  });

  server.on("connection", (socket) => {
    Object.defineProperty(socket, "bytesRead", { value: 0 });
  });

  const { start, dispose } = listen(server, port);

  await start();

  const answer = ask(port, "/");

  await vi.waitUntil(() => answers.length > 0);

  const end = dispose();

  answers[0]?.();
  expect(await answer).toBe("late");
  await end;
});

test("leaves a server for HTTP/2 alone that handles its streams itself", async () => {
  const port = await findPort();
  const server = createHttp2Server();

  server.on("stream", (stream) => {
    stream.end("a stream");
  });

  const { start, dispose } = listen(server, port);

  await start();
  // With one of these, Node would answer the streams in a way of its own.
  expect(server.listenerCount("request")).toBe(0);

  const session = connect(`http://localhost:${port}`);

  expect(await text(session.request({ ":path": "/" }))).toBe("a stream");
  await dispose();
});

test("answers a client that asks one thing after the other once more, and then it has to go", async () => {
  const port = await findPort();
  const answers: (() => void)[] = [];

  const server = createServer((_, response) => {
    // What is said already stays as it is.
    if (answers.length === 0) {
      response.flushHeaders();
    }

    answers.push(() => {
      response.end("answer");
    });
  });

  // It would end the connection between two requests, and here it is always busy.
  vi.spyOn(server, "closeIdleConnections").mockReturnValue();

  const { start, dispose } = listen(server, port);
  const said = { text: "" };

  const answerNext = async (count: number) => {
    await vi.waitUntil(() => answers.length === count);
    answers[count - 1]?.();
    await vi.waitUntil(() => said.text.split("answer").length === count + 1);
  };

  await start();

  const client = connectNet(port).setEncoding("utf8");
  const question = `GET / HTTP/1.1\r\nHost: localhost:${port}\r\n\r\n`;

  client.on("data", (text: string) => {
    said.text += text;
  });
  client.write(question);
  await vi.waitUntil(() => answers.length === 1);

  const end = dispose();

  await answerNext(1);
  expect(said.text).toContain("Connection: keep-alive");
  said.text = "answer";
  client.write(question);
  await answerNext(2);
  expect(said.text).toContain("Connection: close");
  await end;
});

test("tells whoever asked before the end to open a new connection for the next question", async () => {
  const port = await findPort();
  const responses: ServerResponse[] = [];

  const server = createServer((_, response) => {
    responses.push(response);
  });

  const { start, dispose } = listen(server, port);

  await start();

  const answer = fetch(`http://localhost:${port}`);

  await vi.waitUntil(() => responses.length === 1);

  const end = dispose();

  responses[0]?.end("late");
  expect((await answer).headers.get("connection")).toBe("close");
  await end;
});

test("starts once, however often it is asked, because a retry asks again", async () => {
  const { start, dispose } = listen(createServer(), await findPort());

  await Promise.all([start(), start()]);
  await start();
  await expect(dispose()).resolves.toBeUndefined();
});

test("does not wait for a client of HTTP/2 that keeps its session, and answers what it asked", async () => {
  const port = await findPort();
  const answers: (() => void)[] = [];

  const { start, dispose } = listen(
    createHttp2Server((_, response) => {
      answers.push(() => {
        response.end("late");
      });
    }),
    port,
  );

  await start();

  const session = connect(`http://localhost:${port}`);
  const answer = text(session.request({ ":path": "/" }));

  await vi.waitUntil(() => answers.length > 0);

  const end = dispose();

  answers[0]?.();
  expect(await answer).toBe("late");
  await end;
});

test("forgets a connection that is gone, or a server that runs for months would keep all of them", async () => {
  const port = await findPort();
  const server = createServer();
  const { start, dispose } = listen(server, port);
  const destroy = vi.fn();
  const gone = vi.fn();

  server.on("connection", (socket) => {
    socket.once("close", () => {
      vi.spyOn(socket, "destroy").mockImplementation(destroy);
      gone();
    });
  });
  await start();
  connectNet(port).end();
  await vi.waitUntil(() => gone.mock.calls.length > 0);
  await dispose();
  expect(destroy).not.toHaveBeenCalled();
});

test("forgets with HTTP/2 whoever left without an answer", async () => {
  const port = await findPort();
  const setHeader = vi.fn();
  const gone = vi.fn();

  const server = createHttp2Server((_, response) => {
    vi.spyOn(response, "setHeader").mockImplementation(setHeader);
    response.once("close", gone);
  });

  const { start, dispose } = listen(server, port);

  await start();

  const session = connect(`http://localhost:${port}`);

  session.request({ ":path": "/" }).on("error", () => {});
  await once(server, "request");
  session.destroy();
  await vi.waitUntil(() => gone.mock.calls.length > 0);
  await dispose();
  expect(setHeader).not.toHaveBeenCalled();
});

test("forgets a session that is gone, or a server that runs for months would keep all of them", async () => {
  const port = await findPort();
  const server = createHttp2Server();
  const { start, dispose } = listen(server, port);
  const gone = vi.fn();
  const closes: MockInstance[] = [];

  server.on("session", (session) => {
    // It still closes, because an older Node ends the session with it.
    closes.push(vi.spyOn(session, "close"));
    session.once("close", gone);
  });
  await start();

  const session = connect(`http://localhost:${port}`);

  await once(session, "connect");
  session.close();
  await vi.waitUntil(() => gone.mock.calls.length > 0);

  const [close] = closes;

  // Node calls it too, until then.
  close?.mockClear();
  await dispose();
  expect(close).not.toHaveBeenCalled();
});
