/** For what nothing else would tell. Not thrown on purpose: an error that nobody catches ends a server. */
export const complain = (sentence: string, error: unknown) => {
  console.error(sentence, error);
};
