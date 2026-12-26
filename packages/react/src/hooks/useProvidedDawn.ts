import { use } from "react";
import { DawnContext } from "src/context/DawnContext";

export const useProvidedDawn = (reader: string) => {
  const app = use(DawnContext);

  if (app === undefined) {
    throw new Error(`${reader} was called outside the DawnProvider.`);
  }

  return app;
};
