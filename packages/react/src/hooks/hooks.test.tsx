// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { DawnProvider } from "src/context/DawnProvider";
import { createShop } from "src/hooks/hooks.fixture";
import { useDawn } from "src/hooks/useDawn";
import { useDawnStatus } from "src/hooks/useDawnStatus";
import { describe, expect, test } from "vitest";

describe("the hooks", () => {
  test("without a provider say which one was called", () => {
    expect(() => renderHook(useDawn)).toThrow(
      new Error("useDawn was called outside the DawnProvider."),
    );
    expect(() => renderHook(useDawnStatus)).toThrow(
      new Error("useDawnStatus was called outside the DawnProvider."),
    );
  });

  test("give the app of the provider, and what it is now", async () => {
    const { app, content, flags, pass } = createShop();

    const wrapper = ({ children }: PropsWithChildren) => (
      <DawnProvider app={app} splash={children} failed={() => children}>
        {children}
      </DawnProvider>
    );

    const { result } = renderHook(
      () => ({ app: useDawn(), now: useDawnStatus() }),
      { wrapper },
    );

    expect(result.current.app).toBe(app);
    expect(result.current.now).toEqual({
      status: "starting",
      waiting: ["content", "flags"],
    });

    content.up();
    flags.up();
    await act(() => pass(0));
    expect(result.current.now).toEqual({ status: "ready", without: [] });
  });
});
