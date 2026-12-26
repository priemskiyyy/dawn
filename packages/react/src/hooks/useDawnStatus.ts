import { useSyncExternalStore } from "react";
import { useProvidedDawn } from "src/hooks/useProvidedDawn";
import type { RegisteredStatus } from "src/types/RegisteredStatus";

/**
 * What the app is now, for a line such as "Offers are not here at the moment". Only whoever calls it renders again.
 *
 * @example
 * ```tsx
 * const now = useDawnStatus();
 * const isWithoutOffers = now.status === "ready" && now.without.includes("perk");
 * ```
 */
export const useDawnStatus = (): RegisteredStatus => {
  const { subscribe, now } = useProvidedDawn("useDawnStatus");

  return useSyncExternalStore(subscribe, now, now);
};
