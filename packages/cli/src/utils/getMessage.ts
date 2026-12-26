import { inspect } from "node:util";

/** What an error says. Not everything that somebody throws is one, and one of Node says only what is in it. */
export const getMessage = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return inspect(error);
  }

  if (error.message !== "") {
    return error.message;
  }

  if (error instanceof AggregateError) {
    return error.errors.map(getMessage).join(", ");
  }

  return error.name;
};
