import { request } from "node:http";
import type { Agent } from "node:http";
import { text } from "node:stream/consumers";

/** Asks a server of this machine. An agent keeps the connection, as a browser does. */
export const ask = (port: number, path: string, agent?: Agent) =>
  new Promise<string>((resolve, reject) => {
    request({ port, path, ...(agent && { agent }) }, (response) => {
      text(response).then(resolve, reject);
    })
      .on("error", reject)
      .end();
  });
