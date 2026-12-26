export type Response = {
  headersSent: boolean;
  setHeader: (name: string, value: string) => unknown;
};
