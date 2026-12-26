/** An error as a line of text. Somebody can throw anything, also what has no text. When no address of a database answers, Node puts all of them into one error that says nothing itself. */
export const toText = (error: unknown): string => {
  if (error instanceof AggregateError && error.message === "") {
    return error.errors.map(toText).join(", ");
  }

  try {
    return String(error);
  } catch {
    return "an error without a text";
  }
};
