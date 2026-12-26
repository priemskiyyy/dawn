import { Chime } from "@priemskiyyy/chime";
import { createMockAdapter as createNotifications } from "@priemskiyyy/chime/mock";
import { Dawn, follow } from "@priemskiyyy/dawn";
import { attack, stress } from "@priemskiyyy/dawn/testing";
import { Gloss } from "@priemskiyyy/gloss";
import { createMockAdapter as createWords } from "@priemskiyyy/gloss/mock";
import { Iris, permission } from "@priemskiyyy/iris";
import { createMockAdapter as createPhone } from "@priemskiyyy/iris/mock";
import { Perk, entitlement } from "@priemskiyyy/perk";
import { createMockAdapter as createShop } from "@priemskiyyy/perk/mock";
import { Shift, task } from "@priemskiyyy/shift";
import { createMockQueue, createMockRuntime } from "@priemskiyyy/shift/mock";
import { Tact } from "@priemskiyyy/tact";
import { createTestStorage } from "@priemskiyyy/tact/testing";

/** For a library whose `start` answers that it failed and never rejects. Dawn hears only what rejects. */
const orThrow = (answer: { status: string; error?: unknown }) => {
  if (answer.status === "failed") {
    throw answer.error;
  }
};

/** Each of them as it is, apart from Chime, and an account over two of them. */
const createApp = () => {
  const perk = new Perk({
    adapter: createShop().adapter,
    schema: { premium: entitlement() },
  });

  const tact = new Tact({
    moments: ["saved"],
    asks: { premium: { after: { saved: 5 } } },
    storage: createTestStorage(),
  });

  const chime = new Chime({
    adapter: createNotifications().adapter,
    schema: {},
  });

  return new Dawn({
    parts: {
      gloss: {
        part: new Gloss({
          source: "en",
          adapter: createWords().adapter,
          languages: {},
        }),
      },
      iris: {
        part: new Iris({
          permissions: {
            camera: permission({ reason: "Scan tickets at the door" }),
          },
          adapter: createPhone({ permissions: { camera: "askable" } }).adapter,
        }),
      },
      chime: {
        part: {
          start: async () => orThrow(await chime.start()),
          dispose: chime.dispose,
        },
      },
      shift: {
        part: new Shift({
          namespace: "test",
          runtime: createMockRuntime(),
          queue: createMockQueue(),
          tasks: { send: task({ run: () => {} }) },
        }),
      },
      perk: { part: perk },
      tact: { part: tact, needs: ["perk"] },
      account: {
        part: follow({
          source: { get: () => "ada", subscribe: () => () => {} },
          id: (id) => id,
          each: (id) =>
            new Dawn({
              parts: {
                perk: {
                  part: {
                    start: () => perk.identity(id),
                    dispose: () => perk.identity(null),
                  },
                },
                tact: {
                  part: {
                    start: () => tact.start(id),
                    dispose: () => tact.start(),
                  },
                },
              },
            }),
        }),
        needs: ["perk", "tact"],
      },
    },
  });
};

/** Gloss without its words and Chime without its phone, first as they are and then with `orThrow`. */
const createBrokenApp = (listen: typeof orThrow) => {
  const notifications = createNotifications();

  notifications.controls.ready = () => Promise.reject(new Error("no phone"));

  const chime = new Chime({ adapter: notifications.adapter, schema: {} });

  const gloss = new Gloss({
    source: "en",
    adapter: createWords().adapter,
    languages: { uk: () => Promise.reject(new Error("no words")) },
    detect: () => ["uk"],
  });

  return new Dawn({
    parts: {
      chime: {
        part: { start: async () => listen(await chime.start()) },
        optional: "5s",
      },
      gloss: {
        part: { start: async () => listen(await gloss.start()) },
        optional: "5s",
      },
    },
  });
};

const app = createApp();
const answer = await app.start();
const unended = await app.dispose();
const unheard = await createBrokenApp(() => {}).start();
const heard = await createBrokenApp(orThrow).start();

process.stdout.write(
  JSON.stringify({
    answer,
    unended,
    unheard,
    heard,
    attack: await attack(createApp, { slow: 10 }),
    stress: await stress(createApp, { runs: 100, slow: 10 }),
  }),
);
