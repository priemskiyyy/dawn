import type { Status } from "@priemskiyyy/dawn";

type Failure = Extract<Status, { status: "failed" }>;

type Word = Exclude<Status, Failure>["status"];

const SCREENS: { [Now in Word]: "splash" | "children" } = {
  idle: "splash",
  starting: "splash",
  ready: "children",
  // Nothing of it is there any more, so neither is whatever needs it.
  ended: "splash",
};

/** What has to be on the screen now. It is the same as before as long as the same is due, so that nothing renders again because somebody optional came late. */
export const readScreen = <Failed extends Failure>(
  now: Exclude<Status, Failure> | Failed,
) => {
  if (now.status === "failed") {
    return now;
  }

  return SCREENS[now.status];
};
