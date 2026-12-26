import { createContext, use, useEffect, useState } from "react";
import type { PropsWithChildren } from "react";
import { world } from "src/world";

const ThemeContext = createContext("none");

/** A provider with a state of its own, which must not start over when the splash goes. */
export const ThemeProvider = ({ children }: PropsWithChildren) => {
  const [theme, setTheme] = useState("light");

  // React does it twice in StrictMode, and more often only for another one.
  useEffect(() => {
    world.themes += 1;
  }, []);

  return (
    <ThemeContext value={theme}>
      <button onClick={() => setTheme("dark")}>Dark</button>
      <section aria-label="screen">{children}</section>
    </ThemeContext>
  );
};

export const useTheme = () => use(ThemeContext);
