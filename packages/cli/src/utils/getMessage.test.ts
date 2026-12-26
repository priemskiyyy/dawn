import { getMessage } from "src/utils/getMessage";
import { expect, test } from "vitest";

test.each([
  [new TypeError("no"), "no"],
  [new TypeError(), "TypeError"],
  ["offline", "'offline'"],
  [{ code: 3 }, "{ code: 3 }"],
  // What Node throws when no address of a database answers.
  [new AggregateError([new Error("no IPv6"), "no IPv4"]), "no IPv6, 'no IPv4'"],
  [new AggregateError([new Error("no IPv6")], "nobody"), "nobody"],
])("%o says %s", (error, message) => {
  expect(getMessage(error)).toBe(message);
});
