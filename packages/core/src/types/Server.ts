import type { Address } from "src/types/Address";
import type { Response } from "src/types/internal/Response";
import type { Socket } from "src/types/internal/Socket";

/**
 * What `listen` needs from a server. The ones of `node:http`, `node:https`, `node:http2` and `node:net` have it, and so has what Hono, Express and Fastify give you.
 *
 * @example
 * ```ts
 * const server: Server = createServer(handle);
 * ```
 */
export type Server = {
  listen: (address: Address, listening: () => void) => unknown;
  close: (closed: (error?: Error) => void) => unknown;
  once: (event: "error", listener: (error: Error) => void) => unknown;
  off: (event: "error", listener: (error: Error) => void) => unknown;
  on: OnConnection & OnSession;
  /** Whether it speaks HTTP is known only by whoever handles its requests. */
  listenerCount: (event: "request") => number;
  prependListener: (
    event: "request",
    listener: (request: Request, response: Response) => void,
  ) => unknown;
  /** Only HTTP/1 has it. */
  closeIdleConnections?: () => void;
};

type OnConnection = (
  event: "connection" | "secureConnection",
  listener: (socket: Socket) => void,
) => unknown;

/** Only HTTP/2 has sessions. */
type OnSession = (
  event: "session",
  listener: (session: Session) => void,
) => unknown;

type Request = { socket: Socket };

type Session = {
  close: () => void;
  once: (event: "close", listener: () => void) => unknown;
};
