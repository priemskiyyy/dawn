import type { Hint } from "src/types/Hint";

// Whoever has several is told the first one, so that the hint stays one sentence.
type Beginnings = ["listen", "connect", "open", "init", "initialize", "boot"];

// The one that does the most comes first: `disconnect` of a consumer stops it too.
type Endings = ["close", "disconnect", "stop", "end", "shutdown", "destroy"];

type Plain = string | number | boolean | bigint | symbol;

type Called = () => unknown;

type AnyFunction = (...input: never) => unknown;

type Waited = PromiseLike<unknown> | (() => PromiseLike<unknown>);

type NodeServer = { listen: AnyFunction; close: AnyFunction; address: Called };

type IsMissing<Names> = [Names] extends [never] ? true : false;

type First<Names, Found> = Names extends [
  infer Name extends string,
  ...infer Others,
]
  ? Name extends Found
    ? Name
    : First<Others, Found>
  : never;

/** Only what is a function. A `close` that is a price is none of our business. */
type MethodOf<P, Shape = AnyFunction> = {
  [Key in keyof P]: P[Key] extends Shape ? Key : never;
}[keyof P];

type Lent = { release: AnyFunction } | { close: AnyFunction };

/** The `connect` of a pool lends somebody a client. */
type IsPool<P> = P extends { connect: () => PromiseLike<P> }
  ? false
  : P extends { connect: () => PromiseLike<Lent> }
    ? true
    : false;

type BeginningOf<P, Shape> = First<
  Beginnings,
  IsPool<P> extends true
    ? Exclude<MethodOf<P, Shape>, "connect">
    : MethodOf<P, Shape>
>;

/** With what it is called is known only by whoever writes it. */
type CallOf<P, Name extends string> = Name extends "listen"
  ? "it.listen(...)"
  : P extends { [Key in Name]: Called }
    ? `it.${Name}()`
    : `it.${Name}(...)`;

/** What to write for the start, whatever it is called in there. */
type StartOf<P> = P extends { start: unknown }
  ? "start: () => it.start()"
  : "listen" extends BeginningOf<P, AnyFunction>
    ? WrittenStart<P>
    : P extends { ready: () => PromiseLike<unknown> }
      ? "start: () => it.ready()"
      : P extends { ready: PromiseLike<unknown> }
        ? "start: () => it.ready"
        : WrittenStart<P>;

type WrittenStart<P> = `start: () => ${CallOf<P, BeginningOf<P, AnyFunction>>}`;

type EndOf<P> = P extends { dispose: unknown }
  ? "dispose: () => it.dispose()"
  : never;

/** Whatever of it there is, with a comma in between. */
type Written<Start extends string, End extends string> =
  IsMissing<Start> extends true
    ? `{ ${End} }`
    : IsMissing<End> extends true
      ? `{ ${Start} }`
      : `{ ${Start}, ${End} }`;

/** What knows how to end and has a beginning that wants something, such as the `open` of a link, may well be up already. */
type MistakeAtStart<P> =
  IsMissing<BeginningOf<P, Called>> extends false
    ? Hint<`It has "${BeginningOf<P, Called>}" and no "start", so nobody would start it. Write ${Written<StartOf<P>, EndOf<P>>}`>
    : P extends { ready: Waited }
      ? Hint<`It has "ready" and no "start", so nobody would wait for it. Write ${Written<StartOf<P>, EndOf<P>>}`>
      : P extends { dispose: unknown }
        ? never
        : MistakeAsWhole<P>;

/** It neither starts nor ends. A store that is a function has more to it than that, and only wants to be in the list. */
type MistakeAsWhole<P> =
  P extends PromiseLike<unknown>
    ? Hint<"It is a promise, so nobody would wait for it. Write { start: () => it }">
    : "prototype" extends keyof P
      ? Hint<"It is a class, and nobody would make one. Write new in front of it">
      : P extends AnyFunction
        ? IsMissing<keyof P> extends true
          ? Hint<"It is a function, and nobody would call it. Call it yourself, or write { start: it }">
          : never
        : never;

// In brackets, because a start that only throws answers `never`.
type MistakeAtReady<P> = P extends { start: () => infer Answer }
  ? [Answer] extends [PromiseLike<unknown>]
    ? never
    : [Answer] extends [{ ready: Waited }]
      ? Hint<'Its "start" gives back { ready } and no promise, so nobody would wait for it. Write { start: () => it.start().ready, dispose: () => it.dispose() }'>
      : never
  : never;

type Failure = { status: "failed"; problems: unknown[] };

// A Dawn itself can explain, and is known as one. Of a start that may give back anything, nobody knows.
type MistakeAtDawn<P> = P extends { explain: Called }
  ? never
  : P extends { start: () => infer Answer }
    ? unknown extends Answer
      ? never
      : [Extract<Awaited<Answer>, Failure>] extends [never]
        ? never
        : Hint<'Its "start" gives back what another Dawn says, so nobody would hear that it failed. Write { part: app }, without anything around it'>
    : never;

type MistakeAtBegin<P> = P extends { start: unknown }
  ? MistakeAtReady<P> | MistakeAtDawn<P>
  : MistakeAtStart<P>;

/** One for each of a union, and `never` for whatever is right. */
type MistakeOf<P> = P extends Plain
  ? Hint<"It is a plain value, and nobody can start or end that. A line that only has a provider needs no part">
  : // Of what may have any name, nobody knows.
    string extends keyof P
    ? never
    : P extends { dispose: Called }
      ? MistakeAtBegin<P>
      : P extends NodeServer
        ? Hint<'It is a server, and nobody would start or end it. Write listen(it, 3000), with listen from "@priemskiyyy/dawn/node"'>
        : P extends { listen: () => NodeServer }
          ? Hint<'Its "listen" makes a server that nobody would end. Write listen(createServer(it), 3000), with listen from "@priemskiyyy/dawn/node"'>
          : IsMissing<First<Endings, MethodOf<P>>> extends true
            ? MistakeAtBegin<P>
            : Hint<`It has "${First<Endings, MethodOf<P>>}" and no "dispose", so nobody would end it. Write ${Written<StartOf<P>, `dispose: () => it.${First<Endings, MethodOf<P>>}()`>}`>;

/** Nothing, or a hint with what to write: whatever Dawn would pass over in silence does not compile. */
export type Overlooked<P> = [MistakeOf<P>] extends [never]
  ? unknown
  : MistakeOf<P>;
