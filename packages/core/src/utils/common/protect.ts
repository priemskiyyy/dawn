import { complain } from "src/utils/common/complain";

/** Runs what an app handed over. When that breaks, the console says so and the app goes on. */
export const protect = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    complain("Dawn: a listener failed.", error);
  }
};
