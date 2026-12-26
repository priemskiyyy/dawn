/** Whether the work is over before so many milliseconds are. Leaves no timer behind, or a test would wait for it. */
export const isOverWithin = async (work: Promise<unknown>, length: number) => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const isOver = await Promise.race([
    work.then(() => true),
    new Promise<boolean>((resolve) => {
      timer = setTimeout(resolve, length, false);
    }),
  ]);

  clearTimeout(timer);

  return isOver;
};
