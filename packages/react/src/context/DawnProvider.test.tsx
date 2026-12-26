// @vitest-environment jsdom
import { createMockPart } from "@priemskiyyy/dawn/testing";
import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { StrictMode, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { DawnProvider } from "src/context/DawnProvider";
import { createShop } from "src/hooks/hooks.fixture";
import { afterEach, describe, expect, test, vi } from "vitest";

// React does everything twice, which finds what forgets to clean up. It has to be at the root, or the effects run only once.
configure({ reactStrictMode: true });
afterEach(cleanup);

const read = () => document.body.textContent;

const silence = () => vi.spyOn(console, "error").mockImplementation(() => {});

describe("the splash", () => {
  test("has every provider, and the app is started once, although React runs the effect twice", async () => {
    const { Shop, content, flags, pass } = createShop();

    render(<Shop />);
    expect(read()).toBe("SPLASH");

    await act(() => pass(100));
    expect(read()).toBe("SPLASH");
    expect([content.starts, flags.starts]).toEqual([1, 1]);
  });

  test("is over at the same moment as the wait for what is optional", async () => {
    const { Shop, content, pass } = createShop();

    render(<Shop />);
    content.up();
    await act(() => pass(999));
    expect(read()).toBe("SPLASH");

    await act(() => pass(1));
    expect(read()).toBe("HOMEwithout flags");
  });

  test("is never there when the app was ready before, and nobody starts it again", async () => {
    const { app, Shop, content, flags, pass, renders } = createShop();
    const start = app.start();

    content.up();
    flags.fail();
    await pass(0);
    await start;
    render(<Shop />);
    await act(() => pass(0));

    expect(read()).toBe("HOMEwithout flags");
    expect(renders.splash).toBe(0);
    expect(flags.starts).toBe(1);
  });

  test("is nothing if you say nothing, as on a phone", () => {
    const { app } = createShop();

    render(
      <DawnProvider app={app} failed={() => "failed"}>
        home
      </DawnProvider>,
    );

    expect(read()).toBe("");
  });
});

describe("what failed", () => {
  test("is said with the words of the app, and tried again until it works", async () => {
    const { Shop, content, pass, born } = createShop();

    render(<Shop />);
    content.fail(new Error("offline"));
    await act(() => pass(0));
    expect(read()).toBe("NO CONTENT");

    fireEvent.click(screen.getByRole("button"));
    expect(read()).toBe("SPLASH");

    await act(() => pass(5_000));
    expect(read()).toBe("NO CONTENT");

    fireEvent.click(screen.getByRole("button"));
    content.up();
    await act(() => pass(0));
    expect(read()).toBe("HOMEwithout flags");
    expect(content.starts).toBe(3);
    // The providers are the ones from the beginning. React makes two of each in StrictMode.
    expect(born).toEqual([0, 1]);
  });

  test("grows when more fails, and the screen stays the same one", async () => {
    const { Shop, app, content, pass } = createShop();
    const words = createMockPart({ say: (text: string) => text });

    render(<Shop shown={app.with({ words })} />);
    content.fail();
    await act(() => pass(0));
    expect(read()).toBe("no content");

    const button = screen.getByRole("button");

    words.fail();
    await act(() => pass(0));
    expect(read()).toBe("no words and content");
    expect(screen.getByRole("button")).toBe(button);
  });

  test("can be another component from one moment to the next, each with hooks of its own", async () => {
    const { app, content, pass } = createShop();

    const Offline = () => {
      const [text] = useState("offline");

      return text;
    };

    const Broken = () => {
      const [text] = useState("broken");
      const [end] = useState("!");

      return text + end;
    };

    const { rerender } = render(
      <DawnProvider app={app} failed={Offline}>
        home
      </DawnProvider>,
    );

    content.fail();
    await act(() => pass(0));
    expect(read()).toBe("offline");
    rerender(
      <DawnProvider app={app} failed={Broken}>
        home
      </DawnProvider>,
    );
    expect(read()).toBe("broken!");
  });

  test("goes away by itself when what was late comes after all", async () => {
    const { Shop, content, pass } = createShop();

    render(<Shop />);
    await act(() => pass(5_000));
    expect(read()).toBe("NO CONTENT");

    content.up();
    await act(() => pass(0));
    expect(read()).toBe("HOMEwithout flags");
  });
});

describe("the app", () => {
  test("does not render again when something optional comes late, and neither do the providers", async () => {
    const { Shop, content, flags, pass, renders } = createShop();

    render(<Shop />);
    content.up();
    await act(() => pass(1_000));
    expect(read()).toBe("HOMEwithout flags");

    const before = { ...renders };

    flags.up();
    await act(() => pass(0));
    expect(read()).toBe("HOMEwithout nothing");
    expect(renders).toEqual(before);
  });

  test("goes on when React unmounts, and is still ready when it comes back", async () => {
    const { Shop, app, content, flags, pass } = createShop();
    const { unmount } = render(<Shop />);

    content.up();
    flags.up();
    await act(() => pass(0));
    unmount();
    await pass(100);

    expect(app.now()).toEqual({ status: "ready", without: [] });
    expect(content.disposes).toBe(0);

    render(<Shop />);
    expect(read()).toBe("HOMEwithout nothing");
  });

  test("is not shown any more when it ended", async () => {
    const { Shop, app, content, flags, pass } = createShop();

    render(<Shop />);
    content.up();
    flags.up();
    await act(() => pass(0));
    await act(async () => {
      await app.dispose();
    });

    expect(read()).toBe("SPLASH");
  });

  test("can be another one, which is started too, and the old one is left alone", async () => {
    silence();

    const one = createShop();
    const other = createShop();
    const { rerender } = render(<one.Shop />);

    one.content.up();
    one.flags.up();
    await act(() => one.pass(0));
    expect(read()).toBe("HOMEwithout nothing");

    rerender(<one.Shop shown={other.app} />);
    expect(read()).toBe("SPLASH");
    expect(other.content.starts).toBe(1);
    expect(one.app.now().status).toBe("ready");
  });

  test("complains when it is made in a component, because each of them runs until somebody ends it", async () => {
    const complain = silence();
    const { Shop, app } = createShop();
    const { rerender } = render(<Shop />);

    rerender(<Shop />);
    expect(complain).not.toHaveBeenCalled();
    rerender(<Shop shown={app.with({})} />);
    expect(complain).toHaveBeenCalledExactlyOnceWith(
      "DawnProvider: this is another app, and the last one still runs. Make it once, outside of your components, or end the last one first.",
    );
  });

  test("says nothing when the last one ended before", async () => {
    const complain = silence();
    const { Shop, app, content, flags, pass } = createShop();
    const { rerender } = render(<Shop />);

    content.up();
    flags.up();
    await act(async () => {
      await pass(0);
      await app.dispose();
    });
    rerender(<Shop shown={app.with({})} />);
    expect(complain).not.toHaveBeenCalled();
  });

  test("begins anew with the stand-ins of a test, and keeps nothing of the real parts", async () => {
    silence();

    const { Shop, app, born } = createShop();
    const { rerender } = render(<Shop />);

    expect(read()).toBe("SPLASH");

    const before = born.length;

    rerender(<Shop />);
    expect(born.length).toBe(before);
    rerender(
      <Shop shown={app.with({ words: { say: (text) => `${text}?` } })} />,
    );
    expect(read()).toBe("splash?");
    expect(born.length).toBeGreaterThan(before);
  });
});

describe("a page from a server", () => {
  test("has the content, and wakes up without a splash and without a mismatch", async () => {
    const server = createShop();
    const browser = createShop();
    const container = document.createElement("div");
    const onRecoverableError = vi.fn();

    for (const { app, content, flags, pass } of [server, browser]) {
      const start = app.start();

      content.up();
      flags.up();
      await pass(0);
      await start;
    }

    container.innerHTML = renderToString(
      <StrictMode>
        <server.Shop />
      </StrictMode>,
    );
    expect(container.textContent).toBe("HOMEwithout nothing");
    expect(server.renders.splash).toBe(0);

    const root = await act(() =>
      hydrateRoot(
        container,
        <StrictMode>
          <browser.Shop />
        </StrictMode>,
        { onRecoverableError },
      ),
    );

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.textContent).toBe("HOMEwithout nothing");
    expect(browser.renders.splash).toBe(0);
    act(() => {
      root.unmount();
    });
  });
});
