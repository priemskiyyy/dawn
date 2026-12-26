import type { Dawn } from "@priemskiyyy/dawn";
import { CommandError } from "src/utils/CommandError";

const HINT =
  "It needs what makes a new app, as its default export or as `createApp`: export const createApp = () => new Dawn({ … })";

/** By what it can do, because the app may have a copy of Dawn of its own. */
const isApp = (value: unknown): value is Dawn =>
  typeof value === "object" &&
  value !== null &&
  "explain" in value &&
  typeof value.explain === "function" &&
  "with" in value &&
  typeof value.with === "function";

const read = (from: unknown, name: string): unknown => {
  if (typeof from !== "object" || from === null) {
    return undefined;
  }

  return Reflect.get(from, name);
};

/** What makes the app of this module. It throws, with a hint, when there is no such thing. */
export const findCreate = (loaded: unknown, file: string) => {
  const main = read(loaded, "default");

  const create = [
    main,
    read(loaded, "createApp"),
    // Of a file for `require`, all of its exports are the default.
    read(main, "createApp"),
  ].find((one) => typeof one === "function");

  if (create === undefined) {
    throw new CommandError(
      `${file} exports nothing that makes an app. ${HINT}`,
    );
  }

  return () => {
    const app: unknown = Reflect.apply(create, undefined, []);

    if (!isApp(app)) {
      throw new CommandError(`What ${file} exports makes no Dawn. ${HINT}`);
    }

    return app;
  };
};
