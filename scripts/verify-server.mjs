import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { installConsumer } from "./installConsumer.mjs";
import { hasSibling, packSibling } from "./packSibling.mjs";
import { findPort, startPostgres } from "./startPostgres.mjs";

// Installs what is packed, as a shop with Hono, a worker of Relay and a real PostgreSQL would, and asks it to stop in the middle of a job and of a request.

if (!hasSibling("relay")) {
  console.error(
    "NOT RUN: Relay is not on npm yet, and there is no checkout of it beside this one. DAWN_SIBLINGS says in which folder it is.",
  );
  process.exit(1);
}

const consumer = mkdtempSync(path.join(tmpdir(), "dawn-shop-"));

const start = async ({ url, port }) => {
  const child = spawn(process.execPath, ["out/shop.js"], {
    cwd: consumer,
    env: { ...process.env, DATABASE_URL: url, PORT: `${port}` },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const said = { text: "" };

  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8").on("data", (text) => {
      said.text += text;
    });
  }

  const shop = {
    child,
    gone: once(child, "close").then(([code]) => code),
    lines: () => said.text.trim().split("\n"),
    says: async (words) => {
      for (let tries = 0; !said.text.includes(words); tries += 1) {
        assert.ok(
          tries < 1_000,
          `It never said "${words}", but:\n${said.text}`,
        );
        await sleep(10);
      }
    },
    ask: (route, options) => fetch(`http://127.0.0.1:${port}${route}`, options),
  };

  await shop.says("ready in");

  return shop;
};

const query = (url, text) => {
  writeFileSync(
    path.join(consumer, "query.mjs"),
    `import postgres from "postgres"; const sql = postgres(process.argv[2]); console.log(JSON.stringify(await sql.unsafe(process.argv[3]))); await sql.end();`,
  );

  return JSON.parse(
    execFileSync(process.execPath, ["query.mjs", url, text], {
      cwd: consumer,
      encoding: "utf8",
    }),
  );
};

const verify = async (url) => {
  const port = await findPort();
  const first = await start({ url, port });

  assert.equal((await first.ask("/health")).status, 200);
  assert.equal((await first.ask("/orders/a", { method: "POST" })).status, 201);
  assert.equal((await first.ask("/orders/b", { method: "POST" })).status, 201);
  await first.says("invoice a begins");

  const report = first.ask("/report").then((answer) => answer.text());

  await first.says("report begins");
  first.child.kill("SIGTERM");
  await first.says("SIGTERM");
  await assert.rejects(first.ask("/health"), ({ cause }) => {
    assert.equal(cause.code, "ECONNREFUSED");

    return true;
  });
  // The request that was open.
  assert.equal(await report, "a,b");
  assert.equal(await first.gone, 0);
  assert.deepEqual(first.lines().slice(1), [
    "invoice a begins",
    "report begins",
    "SIGTERM, so it ends",
    "invoice a sent",
    "jobs closed",
    "db closed",
  ]);

  // The job that was open is done, and the one that nobody began still waits.
  const orders =
    "select id, invoiced_at is not null as sent from orders order by id";

  assert.deepEqual(query(url, orders), [
    { id: "a", sent: true },
    { id: "b", sent: false },
  ]);
  assert.deepEqual(
    query(
      url,
      "select pid from pg_stat_activity where application_name = 'shop'",
    ),
    [],
  );

  const second = await start({ url, port });

  await second.says("invoice b sent");

  // This time no job keeps the database open for the request.
  const last = second.ask("/report").then((answer) => answer.text());

  await second.says("report begins");
  second.child.kill("SIGINT");
  assert.equal(await last, "a,b");
  assert.equal(await second.gone, 0);
  assert.deepEqual(query(url, orders), [
    { id: "a", sent: true },
    { id: "b", sent: true },
  ]);
};

const { url, stop } = await startPostgres();

try {
  installConsumer({
    consumer,
    name: "server",
    tarballs: packSibling("relay").filter((file) =>
      /relay(?:-postgres)?-\d/.test(path.basename(file)),
    ),
  });
  await verify(url);
  console.log(
    "Hono, a worker of Relay and PostgreSQL: the job and the request that were open at SIGTERM are both finished, what nobody began waits for the next server, and no connection is left.",
  );
} finally {
  stop();
  rmSync(consumer, { recursive: true, force: true });
}
