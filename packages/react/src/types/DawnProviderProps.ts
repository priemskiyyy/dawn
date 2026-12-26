import type { ReactNode } from "react";
import type { FailedProps } from "src/types/FailedProps";
import type { RegisteredDawn } from "src/types/RegisteredDawn";

/**
 * The three things that can be on the screen: a splash, what failed, and your app.
 *
 * @example
 * ```tsx
 * const props: DawnProviderProps = { app, failed: Failed, children: <Navigator /> };
 * ```
 */
export type DawnProviderProps = {
  /** The one that you registered, or the same `with` stand-ins. */
  app: RegisteredDawn;
  /** Until the app is ready. Leave it out on a phone, where the native one is there already. */
  splash?: ReactNode;
  /** A component for when something needed did not start. It has every provider, and it may use hooks. */
  failed: (props: FailedProps) => ReactNode;
  children: ReactNode;
};
