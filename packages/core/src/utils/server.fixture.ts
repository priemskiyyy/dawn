import { createServer } from "node:http";
import { Dawn } from "src/utils/Dawn";
import { listen } from "src/utils/listen";
import { run } from "src/utils/run";

// A process of its own, for run.test.ts. What goes wrong is the first argument, and the port the second.
const [, , wrong, port = "0"] = process.argv;

const say = (line: string) => {
  process.stdout.write(`${line}\n`);
};

const database = { isOpen: false };

const hang = () => new Promise<void>(() => {});

const answer = () => {
  if (database.isOpen) {
    return "answered with a database";
  }

  return "the database is gone";
};

const server = createServer((request, response) => {
  if (request.url === "/health") {
    response.end(app.now().status);

    return;
  }

  say("somebody asks");
  setTimeout(() => {
    response.end(answer());
  }, 300);
});

const app = new Dawn({
  parts: {
    db: {
      part: {
        start: async () => {
          if (wrong === "no database") {
            throw new Error("nobody answers");
          }

          database.isOpen = true;
        },
        dispose: () => {
          database.isOpen = false;
          say("db closed");
        },
      },
    },
    jobs: {
      part: {
        dispose: async () => {
          if (wrong === "a job hangs") {
            await hang();
          }

          if (wrong === "it gives up") {
            process.exitCode = 3;
          }

          say("jobs closed");
        },
      },
      needs: ["db"],
    },
    cache: {
      part: {
        start: async () => {
          if (wrong !== "a start hangs") {
            return;
          }

          say("cache starts");
          // Something has to keep the process alive, as an open connection does.
          setTimeout(() => {}, 60_000);
          await hang();
        },
      },
      within: "1m",
    },
    offers: {
      part: {
        start: async () => {
          throw new Error("no offers today");
        },
      },
      optional: "0s",
    },
    http: {
      part: listen(server, Number.parseInt(port, 10)),
      needs: ["db", "jobs", "cache"],
    },
  },
});

// A machine with much to do can take a second for what does end, too.
await run(app, { within: wrong?.endsWith("hangs") ? "1s" : "10s" });

if (wrong === "it gives up") {
  process.emit("SIGTERM");
}
