/** Whom something waits for in there, because its own name helps nobody. */
export const describeWait = (names: string[]) => {
  if (names.length === 0) {
    return "";
  }

  return `, waiting for "${names.join('" and "')}"`;
};
