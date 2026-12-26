import type { Way } from "src/laws/Way.fixture";
import type { Clock } from "src/types/Clock";
import { hang } from "src/utils/hang.fixture";

/** Comes up, fails or hangs, as its way says. */
export const startLike = ({ name, does }: Way, clock: Clock) => {
  if (does.what === "hangs") {
    return hang();
  }

  const isUp = does.what === "comes up";

  if (does.after > 0) {
    return new Promise<void>((up, fail) => {
      clock.after(does.after, () => {
        if (isUp) {
          up();
        } else {
          fail(new Error(name));
        }
      });
    });
  }

  if (!isUp) {
    throw new Error(name);
  }

  return undefined;
};
