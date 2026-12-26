export const wait = (length: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, length);
  });
