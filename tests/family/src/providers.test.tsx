// @vitest-environment jsdom
import { Beacon } from "@priemskiyyy/beacon";
import { BeaconProvider } from "@priemskiyyy/beacon-react";
import { Dawn } from "@priemskiyyy/dawn";
import { createMockPart } from "@priemskiyyy/dawn/testing";
import { DawnProvider } from "@priemskiyyy/dawn-react";
import { RealtimeClient } from "@priemskiyyy/simulcast";
import { RealtimeProvider, useChannel } from "@priemskiyyy/simulcast-react";
import { createMockAdapter as createRealtime } from "@priemskiyyy/simulcast/mock";
import { cleanup, render } from "@testing-library/react";
import { createLive } from "src/createLive";
import { afterEach, describe, expect, test } from "vitest";

afterEach(cleanup);

const Failed = () => null;

const Notes = ({ heard }: { heard: unknown[] }) => {
  useChannel("notes", (note) => {
    heard.push(note);
  });

  return <p>Notes</p>;
};

/** An app whose connection and whose Beacon wait for a session that nobody has yet. */
const createScene = (isTold: boolean) => {
  const realtime = createRealtime();
  const live = new RealtimeClient({ adapter: realtime.adapter });
  const session = createMockPart();

  const beacon = new Beacon({
    scope: {
      application: "com.example.notes",
      environment: "test",
      platform: "web",
      distribution: "public-web",
    },
    routes: {},
  });

  const app = new Dawn({
    parts: {
      session: { part: session },
      live: {
        part: createLive(live),
        needs: ["session"],
        provide: (children) => (
          <RealtimeProvider
            client={live}
            session={isTold ? { enabled: false } : {}}
          >
            {children}
          </RealtimeProvider>
        ),
      },
      updates: {
        part: beacon,
        needs: ["session"],
        provide: (children) => (
          <BeaconProvider beacon={beacon} start={!isTold}>
            {children}
          </BeaconProvider>
        ),
      },
    },
  });

  return { app, beacon, realtime, session };
};

describe("a provider that is told that Dawn starts its library", () => {
  test("waits for what the part needs, hears the messages, and leaves it alone when React goes", async () => {
    const { app, beacon, realtime, session } = createScene(true);
    const heard: unknown[] = [];

    const { findByText, unmount } = render(
      <DawnProvider app={app} failed={Failed}>
        <Notes heard={heard} />
      </DawnProvider>,
    );

    expect(realtime.connections).toHaveLength(0);
    expect(beacon.status.get()).toMatchObject({ state: "idle" });

    session.up();
    await app.start();
    await findByText("Notes");
    realtime.connections[0]?.subscriptions[0]?.observer.publication({
      data: "a new note",
      native: null,
    });
    unmount();

    expect(heard).toEqual(["a new note"]);
    expect(realtime.connections.map((one) => one.disposeCount)).toEqual([0]);
    expect(beacon.status.get()).toMatchObject({ state: "running" });
  });
});

// Once these two wait for a part, docs/libraries.md can say less.
describe("without that", () => {
  test("Simulcast's connects before the session is there, and Dawn connects once more", async () => {
    const { app, realtime, session } = createScene(false);

    render(
      <DawnProvider app={app} failed={Failed}>
        <p>Notes</p>
      </DawnProvider>,
    );
    expect(realtime.connections).toHaveLength(1);

    session.up();
    await app.start();

    expect(realtime.connections.map((one) => one.disposeCount)).toEqual([1, 0]);
  });

  test("Beacon's ends the session of Dawn when React goes, and Dawn still says up", async () => {
    const { app, beacon, session } = createScene(false);

    const { unmount } = render(
      <DawnProvider app={app} failed={Failed}>
        <p>Notes</p>
      </DawnProvider>,
    );

    session.up();
    await app.start();
    unmount();

    expect(beacon.status.get()).not.toMatchObject({ state: "running" });
    expect(app.explain().map(({ status }) => status)).toEqual([
      "up",
      "up",
      "up",
    ]);
  });
});
