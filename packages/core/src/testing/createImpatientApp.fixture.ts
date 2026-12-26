import { Dawn } from "src/utils/Dawn";

/** Its `http` only ends well when its `jobs` ended at once, and needs them nowhere. */
export const createImpatientApp = () => {
  let isLate = true;

  return new Dawn({
    parts: {
      jobs: {
        part: {
          dispose: () => {
            isLate = false;
          },
        },
      },
      http: {
        part: {
          dispose: async () => {
            await Promise.resolve();

            if (isLate) {
              throw new Error("jobs still run");
            }
          },
        },
      },
    },
  });
};
