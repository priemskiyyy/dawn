/** Does not compile where a case is forgotten. */
export const assertUnreachable = (value: never): never => {
  throw new Error(`Dawn: nobody expected ${JSON.stringify(value)}.`);
};
