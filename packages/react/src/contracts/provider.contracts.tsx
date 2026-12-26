// Typechecked, never run: the provider and the hooks with the app of somebody registered.
import { Dawn } from "@priemskiyyy/dawn";
import type { Answer, Child, Problem } from "@priemskiyyy/dawn";
import type { ReactNode } from "react";
import { DawnProvider } from "src/context/DawnProvider";
import { createShop } from "src/hooks/hooks.fixture";
import { useDawn } from "src/hooks/useDawn";
import { useDawnStatus } from "src/hooks/useDawnStatus";
import type { FailedProps } from "src/types/FailedProps";
import type { ReadRegistered } from "src/types/internal/ReadRegistered";
import type { RegisteredDawn } from "src/types/RegisteredDawn";
import { match } from "ts-pattern";
import { expectTypeOf } from "vitest";

const { app } = createShop();

declare module "src/types/Register" {
  interface Register {
    app: ReturnType<typeof createShop>["app"];
  }
}

type Name = "words" | "content" | "flags";

expectTypeOf<RegisteredDawn>().toEqualTypeOf<typeof app>();

// The core knows nothing of React, and here a provider wraps what React renders all the same.
expectTypeOf<Child>().toEqualTypeOf<ReactNode>();

// Without a registered app every string is a name, and with something else in there nothing is.
expectTypeOf<ReadRegistered<object>>().toEqualTypeOf<Dawn>();

declare const forgotten: ReadRegistered<{ app: typeof createShop }>;

// @ts-expect-error It says what is wrong with it.
export const { now } = forgotten;

const Failed = ({ problems, retry }: FailedProps) => {
  expectTypeOf(problems).toEqualTypeOf<Problem<Name>[]>();

  return <button onClick={retry}>{problems.length}</button>;
};

export const Missing = () => {
  const { start } = useDawn();

  expectTypeOf(start).returns.resolves.toEqualTypeOf<Answer<Name>>();

  return match(useDawnStatus())
    .with({ status: "ready" }, ({ without }) => {
      expectTypeOf(without).toEqualTypeOf<Name[]>();

      // @ts-expect-error Nothing is called flag.
      return without.includes("flag");
    })
    .with({ status: "starting" }, ({ waiting }) => waiting.length)
    .with({ status: "failed" }, ({ problems }) => problems[0]?.part)
    .with({ status: "idle" }, { status: "ended" }, () => null)
    .exhaustive();
};

export const Forgetful = () =>
  match(useDawnStatus())
    .with({ status: "ready" }, () => "ready")
    .with({ status: "starting" }, () => "starting")
    .with({ status: "idle" }, { status: "ended" }, () => null)
    // @ts-expect-error Nobody says what is there when it failed.
    .exhaustive();

export const Page = () => (
  <DawnProvider app={app} splash="…" failed={Failed}>
    <Missing />
  </DawnProvider>
);

export const InTest = () => (
  <DawnProvider app={app.with({ words: { say: () => "" } })} failed={Failed}>
    <Missing />
  </DawnProvider>
);

export const WithoutFailed = () => (
  // @ts-expect-error Then nobody would ever leave the splash.
  <DawnProvider app={app}>
    <Missing />
  </DawnProvider>
);

const another = new Dawn({ parts: { silo: {} } });

export const WithAnother = () => (
  // @ts-expect-error It is not the app that is registered, and the hooks would lie.
  <DawnProvider app={another} failed={Failed}>
    <Missing />
  </DawnProvider>
);

export const wrong = new Dawn({
  parts: {
    // @ts-expect-error React renders no function.
    theme: { provide: () => () => {} },
  },
});
