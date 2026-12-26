import { DawnProvider } from "@priemskiyyy/dawn-react";
import type { RegisteredDawn } from "@priemskiyyy/dawn-react";
import { app as theApp } from "src/app";
import { Failed } from "src/components/Failed";
import { Home } from "src/components/Home";

type RootProps = { app?: RegisteredDawn };

/** There is no `splash` here: the native one is still on the screen. */
export const Root = ({ app = theApp }: RootProps) => (
  <DawnProvider app={app} failed={Failed}>
    <Home />
  </DawnProvider>
);
