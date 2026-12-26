/** One thing that broke in a trial. Two are the same when all but the error is. */
export type Finding = {
  part: string;
  what: "breaks" | "does not end";
  why: string;
};
