import { once } from "node:events";
import { randomInt } from "node:crypto";
import { createServer } from "node:net";

/**
 * A port that nobody uses. It is below the ones that a system hands out by
 * itself, so no other process gets it before the test takes it.
 */
export const findPort = async (): Promise<number> => {
  const port = randomInt(10_000, 32_000);
  const server = createServer().listen(port);

  try {
    await once(server, "listening");
  } catch {
    return findPort();
  }

  server.close();
  await once(server, "close");

  return port;
};
