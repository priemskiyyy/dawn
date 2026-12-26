import type { Anchor } from "@priemskiyyy/anchor";

/**
 * Anchor starts also when its provider does not answer, and says `unavailable` then. This app cannot go on without knowing who is there, so for Dawn that is a failure with a retry: `sync` asks again, and rejects when there is still no answer.
 */
export const startSession = async <User, Native>(
  anchor: Anchor<User, Native, never>,
) => {
  await anchor.start();

  if (anchor.session.get().status === "unavailable") {
    await anchor.sync();
  }
};
