import path from "node:path";
import { CommandError } from "src/utils/CommandError";

/** Node reads no JSX, unless somebody taught it. Its own sentence names the file, and not what to do. */
export const explainJsx = (error: unknown, folder: string) => {
  const file = /Unknown file extension "\.[jt]sx" for (.+)$/.exec(
    String(error),
  )?.[1];

  if (file === undefined) {
    return error;
  }

  return new CommandError(
    `${path.relative(folder, file)} is for JSX, and Node reads none. Install tsx and write NODE_OPTIONS="--import tsx" in front of the command, or call attack(createApp) in a test.`,
  );
};
