/** One part of a random app, and what becomes of it. All times in milliseconds. */
export type Way = {
  name: string;
  needs: string[];
  /** How long the app waits for it, when it can go on without it. */
  optional: number | null;
  within: number;
  does: { what: "comes up" | "fails" | "hangs"; after: number };
};
