import { DawnProvider, useDawn, useDawnStatus } from "@priemskiyyy/dawn-react";
import type { FailedProps, RegisteredDawn } from "@priemskiyyy/dawn-react";
import { Profiler, useState } from "react";
import { useTheme } from "src/ThemeProvider";
import { useWords } from "src/WordsContext";
import { world } from "src/world";
import { match } from "ts-pattern";

/** The status says what became of it. */
const ignore = () => {};

const countSplash = () => {
  world.renders.splash += 1;
};

const countHome = () => {
  world.renders.home += 1;
};

const Splash = () => {
  const { say } = useWords();

  return (
    <Profiler id="splash" onRender={countSplash}>
      <p role="status">
        {say("splash")} {useTheme()}
      </p>
    </Profiler>
  );
};

const Failed = ({ problems, retry }: FailedProps) => {
  const { say } = useWords();
  const [isTold, setIsTold] = useState(false);

  return (
    <div role="alert">
      {say(`no ${problems.map(({ part }) => part).join(" and ")}`)} {useTheme()}
      <button onClick={retry}>Retry</button>
      <button onClick={() => setIsTold(true)}>Why</button>
      {match(isTold)
        .with(true, () => problems.map(({ error }) => String(error)).join())
        .with(false, () => undefined)
        .exhaustive()}
    </div>
  );
};

const Missing = () => {
  const { start } = useDawn();
  const now = useDawnStatus();

  return match(now)
    .with({ status: "ready" }, ({ without }) => (
      <button
        onClick={() => {
          start().then(ignore, ignore);
        }}
      >
        Without {without.join() || "nothing"}
      </button>
    ))
    .with(
      { status: "idle" },
      { status: "starting" },
      { status: "failed" },
      { status: "ended" },
      () => undefined,
    )
    .exhaustive();
};

const Home = () => {
  const { say } = useWords();

  return (
    <Profiler id="home" onRender={countHome}>
      <h1>
        {say("home")} {useTheme()}
      </h1>
    </Profiler>
  );
};

export const App = ({ app }: { app: RegisteredDawn }) => (
  <DawnProvider app={app} splash={<Splash />} failed={Failed}>
    <Home />
    <Missing />
  </DawnProvider>
);
