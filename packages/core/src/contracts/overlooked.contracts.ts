import { Dawn, follow } from "src/index";

// What Dawn would pass over in silence does not compile, and the error says what to write.

declare const worker: { start: () => void; stop: () => Promise<void> };

export const endless = new Dawn({
  // @ts-expect-error nobody would stop it
  parts: { jobs: { part: worker } },
});

declare const connection: { close: () => void; query: () => Promise<number[]> };

export const open = new Dawn({
  // @ts-expect-error nobody would close it
  parts: { db: { part: connection } },
});

declare const disk: {
  open: () => Promise<void>;
  close: () => void;
};

export const closed = new Dawn({
  // @ts-expect-error nobody would open it, and nobody would close it
  parts: { disk: { part: disk } },
});

declare const cache: {
  connect: (options?: { url: string }) => Promise<void>;
  dispose: () => void;
};

export const apart = new Dawn({
  // @ts-expect-error nobody would connect it
  parts: { cache: { part: cache } },
});

declare const consumer: {
  connect: () => Promise<void>;
  stop: () => Promise<void>;
  disconnect: () => Promise<void>;
};

export const connected = new Dawn({
  // @ts-expect-error nobody would connect it, and its "stop" alone keeps the connection
  parts: { orders: { part: consumer } },
});

declare const link: {
  open: (address: string) => Promise<void>;
  close: () => void;
};

export const addressed = new Dawn({
  // @ts-expect-error nobody would close it, and only you know what to open
  parts: { link: { part: link } },
});

declare const broker: {
  connect: () => Promise<{ version: string }>;
  dispose: () => void;
};

export const answering = new Dawn({
  // @ts-expect-error nobody would connect it, whatever it says about itself then
  parts: { broker: { part: broker } },
});

declare const tracker: { init: () => void };

export const quiet = new Dawn({
  // @ts-expect-error nobody would start it, and it has no end
  parts: { tracker: { part: tracker } },
});

declare const lake: {
  ready: Promise<void>;
  end: () => Promise<void>;
};

export const both = new Dawn({
  // @ts-expect-error nobody would wait for it, and nobody would end it
  parts: { lake: { part: lake } },
});

declare const createStore: () => { start: () => void };

export const forgotten = new Dawn({
  // @ts-expect-error nobody would call it
  parts: { store: { part: createStore } },
});

declare class Store {
  start(): void;
}

export const blueprint = new Dawn({
  // @ts-expect-error it is the class, and nobody made one
  parts: { store: { part: Store } },
});

export const begun = new Dawn({
  // @ts-expect-error nobody would wait for a promise
  parts: { store: { part: Promise.resolve() } },
});

export const plain = new Dawn({
  // @ts-expect-error a text cannot be started
  parts: { theme: { part: "dark" } },
});

export const numbered = new Dawn({
  // @ts-expect-error and neither can a number
  parts: { port: { part: 3000 } },
});

declare const silo: { ready: () => Promise<void>; dispose: () => void };

export const early = new Dawn({
  // @ts-expect-error nobody would wait for it
  parts: { silo: { part: silo } },
});

declare const reach: {
  start: () => { ready: Promise<void> };
  dispose: () => void;
};

export const earlyToo = new Dawn({
  // @ts-expect-error its start is no promise, and says so
  parts: { reach: { part: reach } },
});

declare const isTest: boolean;

declare const standIn: { start: () => void; dispose: () => void };

// One of them is right, and that does not hide the other. Beside a bare `{}` it would, because TypeScript itself forgets the other one there.
export const either = new Dawn({
  // @ts-expect-error outside of a test nobody would stop it
  parts: { jobs: { part: isTest ? standIn : worker } },
});

export const eitherAccount = follow({
  source: { get: () => "ada", subscribe: () => () => {} },
  id: (user) => user,
  // @ts-expect-error nobody would stop it for anybody but ada
  each: (user) => {
    if (user === "ada") {
      return standIn;
    }

    return worker;
  },
});

declare const pool: {
  connect: () => Promise<{ release: () => void }>;
  end: () => Promise<void>;
};

export const lent = new Dawn({
  // @ts-expect-error nobody would end it, and to connect is no start, because that lends a client
  parts: { pool: { part: pool } },
});

type NodeServer = {
  listen: (port?: number) => NodeServer;
  close: () => void;
  address: () => string;
};

declare const server: NodeServer;

export const deaf = new Dawn({
  // @ts-expect-error it needs an address, and more than a close
  parts: { http: { part: server } },
});

declare const express: { (request: string): void; listen: () => NodeServer };

export const deafToo = new Dawn({
  // @ts-expect-error it would make a server that nobody ends
  parts: { http: { part: express } },
});

declare const fastify: {
  listen: (options?: { port: number }) => Promise<string>;
  ready: () => Promise<void>;
  close: () => Promise<void>;
};

export const elsewhere = new Dawn({
  // @ts-expect-error nobody would listen, and only its owner knows where
  parts: { http: { part: fastify } },
});

declare const redis: {
  connect: () => Promise<unknown>;
  close: () => Promise<void>;
  destroy: () => void;
};

export const one = new Dawn({
  // @ts-expect-error nobody would end it, and one way to do that is enough
  parts: { redis: { part: redis } },
});

declare class Only {
  private constructor();
  static get(): Only;
}

export const blueprintToo = new Dawn({
  // @ts-expect-error it is the class, also when only the class can make one
  parts: { only: { part: Only } },
});

export const writtenOut = new Dawn({
  parts: {
    jobs: {
      part: { start: () => worker.start(), dispose: () => worker.stop() },
    },
    db: { part: { dispose: connection.close } },
    disk: { part: { start: () => disk.open(), dispose: () => disk.close() } },
    cache: { part: { ...cache, start: () => cache.connect() } },
    tracker: { part: { start: tracker.init } },
    store: { part: createStore() },
    made: { part: new Store() },
    silo: { part: { start: silo.ready, dispose: silo.dispose } },
    reach: {
      part: { start: () => reach.start().ready, dispose: reach.dispose },
    },
  },
});

// Whoever has a `dispose` too knows what it does.
declare const beacon: {
  start: () => void;
  stop: () => void;
  dispose: () => void;
  ready: boolean;
};

declare const market: { close: number; end: string; start: () => never };

// An `open` that is an hour, and a client that is a function and knows how to end.
declare const cinema: { open: number; init: string };

declare const sql: { (query: string): Promise<number[]>; dispose: () => void };

// They are up already, and want something before they do anything.
declare const history: { listen: (run: () => void) => () => void };

declare const links: { open: (url: string) => void; dispose: () => void };

declare const useCart: { (): number; getState: () => number };

// Nobody knows what it is, the compiler neither.
declare const anything: ReturnType<typeof JSON.parse>;

declare const untyped: { [name: string]: ReturnType<typeof JSON.parse> };

export const fine = new Dawn({
  parts: {
    beacon: { part: beacon },
    market: { part: market },
    cinema: { part: cinema },
    sql: { part: sql },
    history: { part: history },
    links: { part: links },
    cart: { part: useCart },
    anything: { part: anything },
    untyped: { part: untyped },
    nothing: { part: {} },
  },
});

declare const shop: Dawn<{ db: string; jobs: string }>;

const wrapped = { start: () => shop.start(), dispose: () => shop.dispose() };

export const swallowed = new Dawn({
  // @ts-expect-error nobody would hear that the shop failed
  parts: { shop: { part: wrapped } },
});

export const inside = new Dawn({ parts: { shop: { part: shop } } });
