import type { Part } from "@priemskiyyy/dawn";
import type { RealtimeClient } from "@priemskiyyy/simulcast";

/** Simulcast gives back how to end the connection, and the part keeps that until the end. */
export const createLive = (client: RealtimeClient): Part => {
  let disconnect: (() => void) | null = null;

  return {
    start: () => {
      disconnect = client.connect();
    },
    dispose: () => {
      disconnect?.();
      disconnect = null;
    },
  };
};
