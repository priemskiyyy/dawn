export type Socket = {
  bytesRead: number;
  destroy: () => unknown;
  once: (event: "close", listener: () => void) => unknown;
};
