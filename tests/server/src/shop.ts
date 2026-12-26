import { createAdaptorServer } from "@hono/node-server";
import { Dawn } from "@priemskiyyy/dawn";
import { listen, run } from "@priemskiyyy/dawn/node";
import { job, Relay } from "@priemskiyyy/relay";
import { postgres as createStore, schema } from "@priemskiyyy/relay-postgres";
import { Hono } from "hono";
import postgres from "postgres";
import { z } from "zod";

// A small shop: an order is written together with the job of its invoice. scripts/verify-server.mjs stops it in the middle of both.
const { DATABASE_URL = "", PORT = "0" } = process.env;

const wait = (length: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, length);
  });

const say = (line: string) => {
  process.stdout.write(`${line}\n`);
};

const sql = postgres(DATABASE_URL, {
  onnotice: () => {},
  connection: { application_name: "shop" },
});

const billing = {
  sendInvoice: job({
    input: z.object({ order: z.object({ id: z.string() }) }),
  }),
};

const relay = new Relay({
  store: createStore({ sql }),
  jobs: { billing },
});

const worker = relay.worker({
  billing: {
    sendInvoice: async ({ order }, { finish }) => {
      say(`invoice ${order.id} begins`);
      await wait(900);
      await finish(async (tx) => {
        await tx`update orders set invoiced_at = now() where id = ${order.id}`;
      });
      say(`invoice ${order.id} sent`);
    },
  },
});

// Its type is written down, because the app holds this server, and TypeScript would go round in circles.
const isReady = (): boolean => app.now().status === "ready";

const hono = new Hono()
  .get("/health", (c) => c.body(null, isReady() ? 200 : 503))
  .post("/orders/:id", async (c) => {
    const id = c.req.param("id");

    await sql.begin(async (tx) => {
      await tx`insert into orders (id) values (${id})`;
      await relay.jobs.billing.sendInvoice({ order: { id } }, { tx });
    });

    return c.text(id, 201);
  })
  .get("/report", async (c) => {
    say("report begins");
    await wait(600);

    const orders = await sql`select id from orders order by id`;

    return c.text(orders.map(({ id }) => `${id}`).join());
  });

const app = new Dawn({
  parts: {
    db: {
      part: {
        start: async () => {
          await sql`create table if not exists orders (id text primary key, invoiced_at timestamptz)`;
          await sql.unsafe(schema);
        },
        dispose: async () => {
          await sql.end();
          say("db closed");
        },
      },
    },
    jobs: {
      part: {
        start: () => {
          worker.start({ atOnce: 1, look: "20ms" });
        },
        dispose: async () => {
          await worker.stop();
          say("jobs closed");
        },
      },
      needs: ["db"],
    },
    http: {
      part: listen(
        createAdaptorServer({ fetch: hono.fetch }),
        Number.parseInt(PORT, 10),
      ),
      needs: ["db", "jobs"],
    },
  },
});

await run(app, { within: "10s" });
