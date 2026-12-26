import { renderToString } from "react-dom/server";
import { App } from "src/App";
import { quickApp } from "src/dawn";

/** Only one of the pages comes from a server. The others begin empty, as in most apps. */
export const render = async (path: string) => {
  if (path !== "/from-server") {
    return "";
  }

  // Before the page is written, so that it has the content and no splash.
  await quickApp.start();

  return renderToString(<App app={quickApp} />);
};
