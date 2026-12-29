import { Anchor } from "@priemskiyyy/anchor";
import { createMockAdapter as createSessions } from "@priemskiyyy/anchor/mock";
import { Beacon } from "@priemskiyyy/beacon";
import { Chime } from "@priemskiyyy/chime";
import { createMockAdapter as createNotifications } from "@priemskiyyy/chime/mock";
import { Dawn, follow } from "@priemskiyyy/dawn";
import { Flare } from "@priemskiyyy/flare";
import { createMockAdapter as createReports } from "@priemskiyyy/flare/mock";
import { Gloss } from "@priemskiyyy/gloss";
import { createMockAdapter as createWords } from "@priemskiyyy/gloss/mock";
import { Iris, permission } from "@priemskiyyy/iris";
import { createMockAdapter as createPhone } from "@priemskiyyy/iris/mock";
import { Junction, intent } from "@priemskiyyy/junction";
import { createMockSource } from "@priemskiyyy/junction/mock";
import { Perk, entitlement } from "@priemskiyyy/perk";
import { createMockAdapter as createShop } from "@priemskiyyy/perk/mock";
import { Prism, flag } from "@priemskiyyy/prism";
import { createMockAdapter as createFlags } from "@priemskiyyy/prism/mock";
import { Pulse } from "@priemskiyyy/pulse";
import { createMockAdapter as createLifecycle } from "@priemskiyyy/pulse/testing";
import { Reach } from "@priemskiyyy/reach";
import { createMockNetwork } from "@priemskiyyy/reach/mock";
import { Shift, task } from "@priemskiyyy/shift";
import { createMockQueue, createMockRuntime } from "@priemskiyyy/shift/mock";
import { Silo, value } from "@priemskiyyy/silo";
import { createMockAdapter as createStorage } from "@priemskiyyy/silo/mock";
import { RealtimeClient } from "@priemskiyyy/simulcast";
import { createMockAdapter as createRealtime } from "@priemskiyyy/simulcast/mock";
import { Tact } from "@priemskiyyy/tact";
import { createTestStorage } from "@priemskiyyy/tact/testing";
import { Trace, event } from "@priemskiyyy/trace";
import { createMockAdapter as createAnalytics } from "@priemskiyyy/trace/mock";
import { createLive } from "src/createLive";
import { orThrow } from "src/orThrow";
import { readUser } from "src/readUser";
import type { User } from "src/User";
import { z } from "zod";

/** The libraries of the family from npm, as parts of one app and with their own mocks. Nothing is wrapped that would fit as it is. */
export const createApp = () => {
  const flare = new Flare({
    destinations: { reports: createReports().adapter },
  });

  const trace = new Trace({
    events: { "App Opened": event() },
    destinations: { analytics: createAnalytics().adapter },
  });

  const silo = new Silo({
    storages: {
      default: {
        adapters: [createStorage({ mode: "async" }).adapter],
        schema: { theme: value({ schema: z.string(), fallback: "light" }) },
      },
    },
  });

  const anchor = new Anchor({
    adapter: createSessions<User>({
      answer: {
        status: "signed-in",
        principal: { authority: "test", subject: "ada", tenant: null },
        user: { id: "ada" },
        context: null,
        guest: false,
        impersonated: false,
      },
    }).adapter,
  });

  const prism = new Prism({
    adapter: createFlags(),
    flags: { composer: flag(z.boolean(), { fallback: false }) },
  });

  const reach = new Reach({ adapter: createMockNetwork().adapter });
  const pulse = new Pulse({ adapter: createLifecycle().adapter });

  const beacon = new Beacon({
    scope: {
      application: "com.example.notes",
      environment: "test",
      platform: "web",
      distribution: "public-web",
    },
    routes: {},
  });

  const junction = new Junction({
    intents: { openNote: intent(z.object({ noteId: z.string() })) },
    sources: { links: createMockSource<string>().source },
  });

  const live = new RealtimeClient({ adapter: createRealtime().adapter });

  const gloss = new Gloss({
    source: "en",
    adapter: createWords().adapter,
    languages: {},
  });

  const iris = new Iris({
    permissions: { camera: permission({ reason: "Scan tickets at the door" }) },
    adapter: createPhone({ permissions: { camera: "askable" } }).adapter,
  });

  const chime = new Chime({
    adapter: createNotifications().adapter,
    schema: {},
  });

  const shift = new Shift({
    namespace: "test",
    runtime: createMockRuntime(),
    queue: createMockQueue(),
    tasks: { send: task({ run: () => {} }) },
  });

  const perk = new Perk({
    adapter: createShop().adapter,
    schema: { premium: entitlement() },
  });

  const tact = new Tact({
    moments: ["saved"],
    asks: { premium: { after: { saved: 5 } } },
    storage: createTestStorage(),
  });

  return new Dawn({
    parts: {
      flare: { part: flare },
      trace: { part: trace },
      pulse: { part: pulse },
      silo: { part: { start: silo.ready, dispose: silo.dispose } },
      session: { part: anchor, needs: ["silo"] },
      flags: {
        part: {
          start: () => prism.start({ context: {} }),
          dispose: () => prism.dispose(),
        },
        needs: ["silo"],
        optional: "500ms",
      },
      network: {
        part: { start: () => reach.start().ready, dispose: reach.dispose },
        optional: "0s",
      },
      updates: { part: beacon, optional: "0s" },
      links: { part: junction, needs: ["session"] },
      live: { part: createLive(live), needs: ["session"], optional: "1s" },
      words: { part: gloss },
      permissions: { part: iris },
      notifications: {
        part: {
          start: async () => orThrow(await chime.start()),
          dispose: chime.dispose,
        },
      },
      uploads: { part: shift },
      purchases: { part: perk },
      popups: { part: tact, needs: ["purchases"] },
      account: {
        part: follow({
          source: anchor.session,
          id: readUser,
          each: (id) =>
            new Dawn({
              parts: {
                analytics: {
                  part: {
                    start: () => {
                      trace.user({ id });
                    },
                    dispose: () => {
                      trace.user(null);
                    },
                  },
                },
                purchases: {
                  part: {
                    start: () => perk.identity(id),
                    dispose: () => perk.identity(null),
                  },
                },
                popups: {
                  part: {
                    start: () => tact.start(id),
                    dispose: () => tact.start(),
                  },
                },
              },
            }),
        }),
        needs: ["session", "trace", "purchases", "popups"],
      },
    },
  });
};
