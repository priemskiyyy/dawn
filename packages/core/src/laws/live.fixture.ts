import type { Dawn } from "src/utils/Dawn";

/** Starts the app, and again whenever it failed. Now and then also while it is ready, for what is optional. */
export const live = async (
  app: Dawn,
  { pass, length }: { pass: (length: number) => Promise<void>; length: number },
) => {
  const answers = [app.start()];

  for (let now = 0; now < length; now += 1) {
    const { status } = app.now();

    if (status === "failed" || (status === "ready" && now % 30 === 0)) {
      answers.push(app.start());
    }

    await pass(1);
  }

  return answers;
};
