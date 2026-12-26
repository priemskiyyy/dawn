import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import type { DawnProviderProps } from "src/types/DawnProviderProps";
import { readScreen } from "src/utils/readScreen";
import { startApp } from "src/utils/startApp";

/** Below the providers, so that they stay as they are when the screen changes. */
export const Screen = ({
  app,
  splash,
  failed: Failed,
  children,
}: DawnProviderProps): ReactNode => {
  const read = () => readScreen(app.now());
  const screen = useSyncExternalStore(app.subscribe, read, read);

  if (screen === "splash") {
    return splash;
  }

  if (screen === "children") {
    return children;
  }

  const retry = () => {
    startApp(app);
  };

  // An element, so that it may use hooks and reads the providers around it.
  return <Failed problems={screen.problems} retry={retry} />;
};
