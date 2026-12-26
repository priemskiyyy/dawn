import type { Dawn } from "@priemskiyyy/dawn";

type Shown = Pick<Dawn, "now">;

/** Nobody ends the last one, so its parts would stay open for ever. Mostly the app is made anew in each render. */
export const warnAboutTwo = (last: Shown, next: Shown) => {
  if (last === next || last.now().status === "ended") {
    return;
  }

  console.error(
    "DawnProvider: this is another app, and the last one still runs. Make it once, outside of your components, or end the last one first.",
  );
};
