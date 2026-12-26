declare const hint: unique symbol;

/**
 * A type no value has. The compiler prints its sentence at the mistake, and the sentence says what to write instead.
 *
 * @example
 * ```ts
 * type Forgotten = Hint<"It has a stop and no dispose">;
 * ```
 */
export type Hint<Sentence extends string> = { [hint]: Sentence };
