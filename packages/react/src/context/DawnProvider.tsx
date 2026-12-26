import { useEffect, useRef } from "react";
import { Screen } from "src/components/Screen";
import { DawnContext } from "src/context/DawnContext";
import type { DawnProviderProps } from "src/types/DawnProviderProps";
import { readKey } from "src/utils/readKey";
import { startApp } from "src/utils/startApp";
import { warnAboutTwo } from "src/utils/warnAboutTwo";

/**
 * Shows the splash, what failed, or your app, and puts the provider of every part around whichever it is.
 *
 * It starts the app if nobody did. It never ends it, because React unmounts for reasons of its own. With another app everything in it begins anew.
 *
 * @example
 * ```tsx
 * <DawnProvider app={app} splash={<Splash />} failed={Failed}>
 *   <Navigator />
 * </DawnProvider>
 * ```
 */
export const DawnProvider = ({
  app,
  splash,
  failed,
  children,
}: DawnProviderProps) => {
  const last = useRef(app);

  useEffect(() => {
    warnAboutTwo(last.current, app);
    last.current = app;

    if (app.now().status === "idle") {
      startApp(app);
    }
  }, [app]);

  return (
    // Another app has other parts, and a provider that keeps the old ones would lie.
    <DawnContext key={readKey(app)} value={app}>
      {app.provide(
        <Screen app={app} splash={splash} failed={failed}>
          {children}
        </Screen>,
      )}
    </DawnContext>
  );
};
