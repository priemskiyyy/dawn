import type { Address } from "src/types/Address";
import type { Response } from "src/types/internal/Response";
import type { Socket } from "src/types/internal/Socket";
import type { Server } from "src/types/Server";

const HOW_OFTEN = 50;

/**
 * A server of Node as a part. It is up when it listens, and down when the last open request is answered. Where it listens can be a function, for a port that another part reads first.
 *
 * @example
 * ```ts
 * const app = new Dawn({
 *   parts: {
 *     db: { part: { start: () => sql`select 1`, dispose: () => sql.end() } },
 *     http: { part: listen(createServer(handle), 3000), needs: ["db"] },
 *   },
 * });
 * ```
 */
export const listen = (server: Server, address: Address | (() => Address)) => {
  const sessions = new Set<{ close: () => void }>();
  /** Each connection with the last answer that it asked for. `null` as long as it asked for none. */
  const sockets = new Map<Socket, Response | null>();
  /** `null` before the start, and after one that failed. */
  let listening: Promise<void> | null = null;
  let isEnding = false;

  server.on("session", (session) => {
    sessions.add(session);
    session.once("close", () => {
      sessions.delete(session);
    });
  });

  const watch = (socket: Socket) => {
    sockets.set(socket, null);
    socket.once("close", () => {
      sockets.delete(socket);
    });
  };

  // With TLS each client has two of them, and only the second one knows whether somebody asked.
  server.on("connection", watch);
  server.on("secureConnection", watch);

  /** Or a client that asks one thing after the other would never go. */
  const sendAway = (response: Response) => {
    if (!response.headersSent) {
      response.setHeader("Connection", "close");
    }
  };

  const watchRequests = () => {
    // Node treats a server for HTTP/2 in another way as soon as somebody listens to this.
    if (server.listenerCount("request") === 0) {
      return;
    }

    server.prependListener("request", ({ socket }, response) => {
      // With HTTP/2 this is no connection but what stands for one, and nobody would say that it is gone.
      if (sockets.has(socket)) {
        sockets.set(socket, response);
      }

      if (isEnding) {
        sendAway(response);
      }
    });
  };

  /** A client keeps its connection after the answer, and a browser opens some before it asks. `close` waits for both. */
  const closeIdle = () => {
    server.closeIdleConnections?.();

    // What is open in a session is still answered.
    for (const session of sessions) {
      session.close();
    }

    for (const [socket, response] of sockets) {
      // Bun does not count the bytes, so only who asked for nothing can be quiet.
      if (response === null && socket.bytesRead === 0) {
        socket.destroy();
      }
    }
  };

  const open = async () => {
    const place = typeof address === "function" ? address() : address;

    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(place, () => {
        server.off("error", reject);
        resolve();
      });
    });
    watchRequests();
  };

  return {
    // Node refuses to listen twice, and a retry may ask again.
    start: () => {
      listening =
        listening ??
        open().catch((error: unknown) => {
          listening = null;
          throw error;
        });

      return listening;
    },
    dispose: () =>
      new Promise<void>((resolve, reject) => {
        isEnding = true;

        for (const response of sockets.values()) {
          if (response !== null) {
            sendAway(response);
          }
        }

        // Again and again, because whatever is busy now is idle later.
        const timer = setInterval(closeIdle, HOW_OFTEN);

        server.close((error) => {
          clearInterval(timer);

          if (error === undefined) {
            resolve();

            return;
          }

          reject(error);
        });
        closeIdle();
      }),
  };
};
