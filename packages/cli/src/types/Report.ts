export type Report = {
  /** For people. */
  text: string;
  /** For a program. */
  data: object;
  /** Whatever is not as it should be, one sentence each. */
  problems: string[];
};
