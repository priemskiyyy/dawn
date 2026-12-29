/** For a library whose `start` answers that it failed and never rejects. Dawn hears only what rejects. */
export const orThrow = (answer: { status: string; error?: unknown }) => {
  if (answer.status === "failed") {
    throw answer.error;
  }
};
