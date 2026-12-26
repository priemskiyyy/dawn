import type { ReactNode } from "react";

export { DawnProvider } from "src/context/DawnProvider";
export { useDawn } from "src/hooks/useDawn";
export { useDawnStatus } from "src/hooks/useDawnStatus";

export type { DawnProviderProps } from "src/types/DawnProviderProps";
export type { FailedProps } from "src/types/FailedProps";
export type { Register } from "src/types/Register";
export type { RegisteredDawn } from "src/types/RegisteredDawn";
export type { RegisteredStatus } from "src/types/RegisteredStatus";

declare module "@priemskiyyy/dawn" {
  interface Markup {
    child: ReactNode;
  }
}
