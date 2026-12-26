import { once } from "node:events";
import { createServer } from "node:net";

/** A port that nobody uses. */
export const findPort = async () => {
  const server = createServer().listen(0);

  await once(server, "listening");

  const address = server.address();

  server.close();

  if (address === null || typeof address === "string") {
    throw new Error("The server has no port.");
  }

  return address.port;
};
