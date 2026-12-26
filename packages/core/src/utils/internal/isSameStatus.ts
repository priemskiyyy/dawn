import type { Status } from "src/types/Status";

/** The word, and whatever is said besides it. */
const listDetails = (now: Status): unknown[] => Object.values(now).flat();

/** Whether nobody has to hear of it. */
export const isSameStatus = (one: Status, other: Status) => {
  const details = listDetails(one);
  const others = listDetails(other);

  return (
    details.length === others.length &&
    details.every((detail, index) => detail === others[index])
  );
};
