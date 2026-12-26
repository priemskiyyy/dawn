import type { Way } from "src/laws/Way.fixture";
import type { Patience } from "src/types/Patience";

export const choosePatience = ({ optional, within }: Way): Patience => {
  if (optional === null) {
    return { within: `${within}ms` };
  }

  return { optional: `${optional}ms` };
};
